'use client';

import { type RefObject, useActionState, useEffect } from 'react';
import type { ConfirmFormError, ConfirmFormState } from '@/app/[locale]/cuenta/confirmar/actions';

export type ConfirmAction = (
  previous: ConfirmFormState,
  formData: FormData,
) => Promise<ConfirmFormState>;

const IDLE: ConfirmFormState = { status: 'idle' };
const CODE_ERRORS: ReadonlySet<ConfirmFormError> = new Set([
  'codigo-invalido',
  'codigo-incorrecto',
  'codigo-vencido',
]);

/**
 * ViewModel de «Confirmar tu cuenta» (US1, escenario 4). El estado es local (`useActionState`) y el
 * formulario funciona sin JavaScript. Tras un error conserva el correo, marca el campo que falló y le
 * lleva el foco; al confirmar, lleva el foco al título del resultado.
 */
export function useConfirmAccountViewModel(
  action: ConfirmAction,
  formRef: RefObject<HTMLFormElement | null>,
  doneRef: RefObject<HTMLElement | null>,
) {
  const [state, formAction, pending] = useActionState(action, IDLE);

  useEffect(() => {
    if (state.status === 'error')
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    if (state.status === 'confirmed') doneRef.current?.focus();
  }, [state, formRef, doneRef]);

  const error = state.status === 'error' ? state.error : null;
  return {
    formAction,
    pending,
    email: state.status === 'error' || state.status === 'code-sent' ? state.email : '',
    code: state.status === 'error' ? state.code : '',
    error,
    emailInvalid: error === 'correo-invalido',
    codeInvalid: error !== null && CODE_ERRORS.has(error),
    confirmed: state.status === 'confirmed' ? { alreadyConfirmed: state.alreadyConfirmed } : null,
    codeSent: state.status === 'code-sent' ? { destination: state.destination } : null,
  };
}
