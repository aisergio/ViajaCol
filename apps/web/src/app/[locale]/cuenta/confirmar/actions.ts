'use server';

import { getAccountServices } from '@/server/account-services';
import {
  type ConfirmAccountError,
  EMAIL_MAX,
  confirmAccount,
  resendConfirmationCode,
} from '@/server/application/account/confirmation';

export type ConfirmFormError = ConfirmAccountError | 'no-disponible';

export type ConfirmFormState =
  | { status: 'idle' }
  | { status: 'confirmed'; alreadyConfirmed: boolean }
  | { status: 'code-sent'; email: string; destination: string | null }
  | {
      status: 'error';
      error: ConfirmFormError;
      /** Lo que escribió el usuario (acotado): el formulario lo conserva tras el error. */
      email: string;
      code: string;
    };

const CODE_ECHO_MAX = 12;

function echo(formData: FormData, name: string, max: number): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

/**
 * Confirma la cuenta con el código del correo o, con «Enviar un código nuevo» (`intencion=reenviar`),
 * pide otro (US1, escenario 4; research D-11). Es pública: quien se registra todavía no tiene sesión.
 * No guarda nada: Cognito confirma la cuenta y limita los intentos. El registro de errores no incluye
 * el correo.
 */
export async function confirmarCuenta(
  _previous: ConfirmFormState,
  formData: FormData,
): Promise<ConfirmFormState> {
  const email = echo(formData, 'correo', EMAIL_MAX);
  const code = echo(formData, 'codigo', CODE_ECHO_MAX);

  try {
    const { confirmation } = await getAccountServices();

    if (formData.get('intencion') === 'reenviar') {
      const result = await resendConfirmationCode(confirmation, formData.get('correo'));
      if (result.status === 'sent')
        return { status: 'code-sent', email, destination: result.destination };
      if (result.status === 'already-confirmed')
        return { status: 'confirmed', alreadyConfirmed: true };
      return { status: 'error', error: result.error, email, code };
    }

    const result = await confirmAccount(
      confirmation,
      formData.get('correo'),
      formData.get('codigo'),
    );
    if (result.status === 'confirmed')
      return { status: 'confirmed', alreadyConfirmed: result.alreadyConfirmed };
    // Si el código no sirvió, se vacía para escribir el nuevo; si el dato era inválido, se conserva.
    const keepCode = result.error === 'correo-invalido' || result.error === 'codigo-invalido';
    return { status: 'error', error: result.error, email, code: keepCode ? code : '' };
  } catch (error) {
    console.error(
      '[cuenta] confirmarCuenta falló:',
      error instanceof Error ? error.name : 'error desconocido',
    );
    return { status: 'error', error: 'no-disponible', email, code };
  }
}
