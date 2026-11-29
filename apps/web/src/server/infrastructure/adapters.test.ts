import { createHmac } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { createCognitoIdentityAdmin } from './cognito/identity-admin';
import { createCognitoSignUpConfirmation } from './cognito/sign-up-confirmation';
import { createDynamoUsersRepository } from './dynamodb/users-repository';

const failure = (name: string, message = name) => Object.assign(new Error(message), { name });
const profile = { sub: 'sub-1', displayName: 'Ana', createdAt: 'c', updatedAt: 'u' };

describe('createDynamoUsersRepository', () => {
  it('crea con condición para no pisar un perfil existente', async () => {
    const send = vi.fn().mockResolvedValue({});
    const repo = createDynamoUsersRepository('viajacol-users', 'us-east-2', { send } as never);
    await expect(repo.createIfMissing(profile)).resolves.toEqual(profile);
    expect(send.mock.calls[0]![0].input).toMatchObject({
      TableName: 'viajacol-users',
      Item: profile,
      ConditionExpression: 'attribute_not_exists(#sub)',
    });
  });

  it('si ya existía, devuelve el guardado', async () => {
    const saved = { ...profile, displayName: 'Guardado' };
    const send = vi
      .fn()
      .mockRejectedValueOnce(failure('ConditionalCheckFailedException'))
      .mockResolvedValueOnce({ Item: saved });
    const repo = createDynamoUsersRepository('t', 'us-east-2', { send } as never);
    await expect(repo.createIfMissing(profile)).resolves.toEqual(saved);
  });

  it('actualiza el nombre solo si el perfil existe', async () => {
    const send = vi.fn().mockRejectedValue(failure('ConditionalCheckFailedException'));
    const repo = createDynamoUsersRepository('t', 'us-east-2', { send } as never);
    await expect(repo.updateDisplayName('sub-1', 'Nuevo', 'u2')).resolves.toBeNull();
    expect(send.mock.calls[0]![0].input).toMatchObject({
      Key: { sub: 'sub-1' },
      ConditionExpression: 'attribute_exists(#sub)',
    });
  });

  it('propaga los errores que no son de condición', async () => {
    const send = vi.fn().mockRejectedValue(failure('ProvisionedThroughputExceededException'));
    const repo = createDynamoUsersRepository('t', 'us-east-2', { send } as never);
    await expect(repo.updateDisplayName('sub-1', 'Nuevo', 'u2')).rejects.toThrow(
      'ProvisionedThroughputExceededException',
    );
  });
});

describe('createCognitoIdentityAdmin', () => {
  it('borra por sub en el grupo configurado', async () => {
    const send = vi.fn().mockResolvedValue({});
    await createCognitoIdentityAdmin('us-east-2_abc', 'us-east-2', { send } as never).deleteUser(
      'sub-1',
    );
    expect(send.mock.calls[0]![0].input).toEqual({
      UserPoolId: 'us-east-2_abc',
      Username: 'sub-1',
    });
  });

  it('un usuario que ya no existe no es un error', async () => {
    const send = vi.fn().mockRejectedValue(failure('UserNotFoundException'));
    await expect(
      createCognitoIdentityAdmin('p', 'us-east-2', { send } as never).deleteUser('x'),
    ).resolves.toBeUndefined();
  });
});

describe('createCognitoSignUpConfirmation', () => {
  const settings = { clientId: 'cliente-web', clientSecret: 'secreto-web', region: 'us-east-2' };
  // SECRET_HASH documentado por Cognito: HMAC-SHA256(secreto, usuario + cliente) en Base64.
  const secretHash = createHmac('sha256', 'secreto-web')
    .update('ana@example.com' + 'cliente-web')
    .digest('base64');
  const confirmation = (send: ReturnType<typeof vi.fn>) =>
    createCognitoSignUpConfirmation(settings, { send } as never);

  it('confirma con el cliente, el correo, el código y el SECRET_HASH', async () => {
    const send = vi.fn().mockResolvedValue({});
    await expect(confirmation(send).confirm('ana@example.com', '469120')).resolves.toBe(
      'confirmed',
    );
    expect(send.mock.calls[0]![0].input).toEqual({
      ClientId: 'cliente-web',
      Username: 'ana@example.com',
      ConfirmationCode: '469120',
      SecretHash: secretHash,
    });
  });

  it.each([
    [
      'CodeMismatchException',
      'Invalid verification code provided, please try again.',
      'codigo-incorrecto',
    ],
    ['UserNotFoundException', 'Username/client id combination not found.', 'codigo-incorrecto'],
    [
      'ExpiredCodeException',
      'Invalid code provided, please request a code again.',
      'codigo-vencido',
    ],
    [
      'LimitExceededException',
      'Attempt limit exceeded, please try after some time.',
      'demasiados-intentos',
    ],
    ['TooManyFailedAttemptsException', 'Too many failed attempts.', 'demasiados-intentos'],
    ['TooManyRequestsException', 'Too many requests.', 'demasiados-intentos'],
    [
      'NotAuthorizedException',
      'User cannot be confirmed. Current status is CONFIRMED',
      'already-confirmed',
    ],
  ])('al confirmar, traduce %s', async (name, message, expected) => {
    const send = vi.fn().mockRejectedValue(failure(name, message));
    await expect(confirmation(send).confirm('ana@example.com', '469120')).resolves.toBe(expected);
  });

  it('al confirmar, deja pasar los errores de configuración (por ejemplo, el secreto)', async () => {
    const send = vi
      .fn()
      .mockRejectedValue(
        failure('NotAuthorizedException', 'Unable to verify secret hash for client cliente-web'),
      );
    await expect(confirmation(send).confirm('ana@example.com', '469120')).rejects.toThrow(
      'Unable to verify secret hash',
    );
  });

  it('pide un código nuevo con el SECRET_HASH y devuelve el destino enmascarado', async () => {
    const send = vi.fn().mockResolvedValue({
      CodeDeliveryDetails: {
        Destination: 'a***@e***',
        DeliveryMedium: 'EMAIL',
        AttributeName: 'email',
      },
    });
    await expect(confirmation(send).resendCode('ana@example.com')).resolves.toEqual({
      status: 'sent',
      destination: 'a***@e***',
    });
    expect(send.mock.calls[0]![0].input).toEqual({
      ClientId: 'cliente-web',
      Username: 'ana@example.com',
      SecretHash: secretHash,
    });
  });

  it('sin detalles de entrega, el destino queda vacío', async () => {
    const send = vi.fn().mockResolvedValue({});
    await expect(confirmation(send).resendCode('ana@example.com')).resolves.toEqual({
      status: 'sent',
      destination: null,
    });
  });

  it.each([
    ['InvalidParameterException', 'User is already confirmed.', { status: 'already-confirmed' }],
    [
      'LimitExceededException',
      'Attempt limit exceeded, please try after some time.',
      { status: 'demasiados-intentos' },
    ],
    ['TooManyRequestsException', 'Too many requests.', { status: 'demasiados-intentos' }],
  ])('al pedir un código, traduce %s', async (name, message, expected) => {
    const send = vi.fn().mockRejectedValue(failure(name, message));
    await expect(confirmation(send).resendCode('ana@example.com')).resolves.toEqual(expected);
  });

  it('al pedir un código, deja pasar los fallos de entrega', async () => {
    const send = vi.fn().mockRejectedValue(failure('CodeDeliveryFailureException'));
    await expect(confirmation(send).resendCode('ana@example.com')).rejects.toThrow(
      'CodeDeliveryFailureException',
    );
  });
});
