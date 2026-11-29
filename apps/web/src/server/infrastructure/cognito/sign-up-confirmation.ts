import 'server-only';
import { createHmac } from 'node:crypto';
import {
  CognitoIdentityProviderClient,
  ConfirmSignUpCommand,
  ResendConfirmationCodeCommand,
} from '@aws-sdk/client-cognito-identity-provider';
import type {
  ConfirmOutcome,
  ResendOutcome,
  SignUpConfirmation,
} from '@/server/application/account/ports';

type CognitoClient = Pick<CognitoIdentityProviderClient, 'send'>;

export interface ConfirmationSettings {
  clientId: string;
  clientSecret: string;
  region: string;
}

/** SECRET_HASH de Cognito: HMAC-SHA256 de «usuario + cliente» con el secreto del cliente, en Base64. */
function secretHash(username: string, { clientId, clientSecret }: ConfirmationSettings): string {
  return createHmac('sha256', clientSecret).update(`${username}${clientId}`).digest('base64');
}

const nameOf = (error: unknown) => (error as { name?: unknown } | null)?.name;
const messageOf = (error: unknown) => (error instanceof Error ? error.message : '');
const TOO_MANY = new Set([
  'LimitExceededException',
  'TooManyFailedAttemptsException',
  'TooManyRequestsException',
]);

/**
 * Adaptador de la confirmación del registro (research D-11). Usa las API públicas `ConfirmSignUp` y
 * `ResendConfirmationCode` de Cognito, que no necesitan permisos de IAM pero sí el SECRET_HASH, porque
 * el cliente web tiene secreto. Traduce los errores que el usuario puede resolver y lanza los demás
 * (por ejemplo, un secreto equivocado o un fallo de entrega).
 *
 * Con `PreventUserExistenceErrors`, Cognito responde a un correo sin cuenta como a un código
 * equivocado o a un envío simulado, así que la página no revela qué correos tienen cuenta.
 */
export function createCognitoSignUpConfirmation(
  settings: ConfirmationSettings,
  client?: CognitoClient,
): SignUpConfirmation {
  const cognito = client ?? new CognitoIdentityProviderClient({ region: settings.region });
  const identify = (email: string) => ({
    ClientId: settings.clientId,
    Username: email,
    SecretHash: secretHash(email, settings),
  });

  return {
    async confirm(email, code): Promise<ConfirmOutcome> {
      try {
        await cognito.send(
          new ConfirmSignUpCommand({ ...identify(email), ConfirmationCode: code }),
        );
        return 'confirmed';
      } catch (error) {
        const name = nameOf(error);
        if (name === 'CodeMismatchException' || name === 'UserNotFoundException')
          return 'codigo-incorrecto';
        if (name === 'ExpiredCodeException') return 'codigo-vencido';
        if (typeof name === 'string' && TOO_MANY.has(name)) return 'demasiados-intentos';
        if (
          name === 'NotAuthorizedException' &&
          /current status is confirmed/i.test(messageOf(error))
        )
          return 'already-confirmed';
        throw error;
      }
    },

    async resendCode(email): Promise<ResendOutcome> {
      try {
        const result = await cognito.send(new ResendConfirmationCodeCommand(identify(email)));
        return { status: 'sent', destination: result.CodeDeliveryDetails?.Destination ?? null };
      } catch (error) {
        const name = nameOf(error);
        if (typeof name === 'string' && TOO_MANY.has(name))
          return { status: 'demasiados-intentos' };
        if (name === 'InvalidParameterException' && /already confirmed/i.test(messageOf(error)))
          return { status: 'already-confirmed' };
        throw error;
      }
    },
  };
}
