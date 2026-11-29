import { z } from 'zod';
import type { ConfirmationFailure, SignUpConfirmation } from './ports';

/** Largo máximo de un correo (RFC 5321). */
export const EMAIL_MAX = 254;

/** Correo del registro: sin espacios a los lados y en minúsculas (el grupo no distingue mayúsculas). */
export const signUpEmailSchema = z.string().trim().toLowerCase().pipe(z.email().max(EMAIL_MAX));

/** Código del correo: 6 dígitos. Se aceptan espacios, porque al pegarlo a veces llegan. */
export const confirmationCodeSchema = z
  .string()
  .transform((value) => value.replace(/\s+/g, ''))
  .pipe(z.string().regex(/^[0-9]{6}$/));

export type ConfirmAccountError = 'correo-invalido' | 'codigo-invalido' | ConfirmationFailure;

export type ConfirmAccountResult =
  | { status: 'confirmed'; alreadyConfirmed: boolean }
  | { status: 'error'; error: ConfirmAccountError };

/**
 * Confirma la cuenta con el código del correo (US1, escenario 4). Valida la entrada antes de llamar al
 * proveedor. Una cuenta que ya estaba confirmada también termina bien: la persona solo necesita entrar.
 */
export async function confirmAccount(
  confirmation: SignUpConfirmation,
  rawEmail: unknown,
  rawCode: unknown,
): Promise<ConfirmAccountResult> {
  const email = signUpEmailSchema.safeParse(rawEmail);
  if (!email.success) return { status: 'error', error: 'correo-invalido' };
  const code = confirmationCodeSchema.safeParse(rawCode);
  if (!code.success) return { status: 'error', error: 'codigo-invalido' };

  const outcome = await confirmation.confirm(email.data, code.data);
  if (outcome === 'confirmed' || outcome === 'already-confirmed')
    return { status: 'confirmed', alreadyConfirmed: outcome === 'already-confirmed' };
  return { status: 'error', error: outcome };
}

export type ResendCodeResult =
  | { status: 'sent'; destination: string | null }
  | { status: 'already-confirmed' }
  | { status: 'error'; error: 'correo-invalido' | 'demasiados-intentos' };

/** Pide un código nuevo (US1, escenario 4). Solo exige el correo. */
export async function resendConfirmationCode(
  confirmation: SignUpConfirmation,
  rawEmail: unknown,
): Promise<ResendCodeResult> {
  const email = signUpEmailSchema.safeParse(rawEmail);
  if (!email.success) return { status: 'error', error: 'correo-invalido' };

  const outcome = await confirmation.resendCode(email.data);
  return outcome.status === 'demasiados-intentos'
    ? { status: 'error', error: 'demasiados-intentos' }
    : outcome;
}
