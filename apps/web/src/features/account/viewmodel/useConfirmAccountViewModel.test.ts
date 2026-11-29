import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ConfirmFormState } from '@/app/[locale]/cuenta/confirmar/actions';
import { useConfirmAccountViewModel } from './useConfirmAccountViewModel';

const noRef = <T>() => ({ current: null as T | null });

function render(
  result: ConfirmFormState,
  refs = { form: noRef<HTMLFormElement>(), done: noRef<HTMLHeadingElement>() },
) {
  const action = vi.fn().mockResolvedValue(result);
  const hook = renderHook(() => useConfirmAccountViewModel(action, refs.form, refs.done));
  return { ...hook, action };
}

async function submit(hook: ReturnType<typeof render>) {
  await act(async () => hook.result.current.formAction(new FormData()));
}

describe('useConfirmAccountViewModel', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('empieza vacío, sin errores ni resultados', () => {
    const { result } = render({ status: 'idle' });
    expect(result.current).toMatchObject({
      email: '',
      code: '',
      error: null,
      emailInvalid: false,
      codeInvalid: false,
      confirmed: null,
      codeSent: null,
      pending: false,
    });
  });

  it.each(['codigo-invalido', 'codigo-incorrecto', 'codigo-vencido'] as const)(
    '«%s» marca el campo del código y conserva el correo',
    async (error) => {
      const hook = render({ status: 'error', error, email: 'ana@example.com', code: '' });
      await submit(hook);
      await waitFor(() => expect(hook.result.current.error).toBe(error));
      expect(hook.result.current).toMatchObject({
        codeInvalid: true,
        emailInvalid: false,
        email: 'ana@example.com',
      });
    },
  );

  it('un correo inválido marca solo el campo del correo', async () => {
    const hook = render({
      status: 'error',
      error: 'correo-invalido',
      email: 'ana@',
      code: '469120',
    });
    await submit(hook);
    await waitFor(() => expect(hook.result.current.emailInvalid).toBe(true));
    expect(hook.result.current).toMatchObject({ codeInvalid: false, code: '469120' });
  });

  it.each(['demasiados-intentos', 'no-disponible'] as const)(
    '«%s» es un error general: no marca campos',
    async (error) => {
      const hook = render({ status: 'error', error, email: 'ana@example.com', code: '469120' });
      await submit(hook);
      await waitFor(() => expect(hook.result.current.error).toBe(error));
      expect(hook.result.current).toMatchObject({ emailInvalid: false, codeInvalid: false });
    },
  );

  it('al enviar un código nuevo, expone el destino y conserva el correo', async () => {
    const hook = render({
      status: 'code-sent',
      email: 'ana@example.com',
      destination: 'a***@e***',
    });
    await submit(hook);
    await waitFor(() => expect(hook.result.current.codeSent).toEqual({ destination: 'a***@e***' }));
    expect(hook.result.current).toMatchObject({ email: 'ana@example.com', code: '', error: null });
  });

  it('al confirmar, expone si ya estaba confirmada', async () => {
    const hook = render({ status: 'confirmed', alreadyConfirmed: true });
    await submit(hook);
    await waitFor(() => expect(hook.result.current.confirmed).toEqual({ alreadyConfirmed: true }));
  });

  it('lleva el foco al primer campo con error', async () => {
    const form = document.createElement('form');
    const input = document.createElement('input');
    input.setAttribute('aria-invalid', 'true');
    form.append(input);
    document.body.append(form);
    const hook = render(
      { status: 'error', error: 'codigo-vencido', email: 'ana@example.com', code: '' },
      { form: { current: form }, done: noRef<HTMLHeadingElement>() },
    );
    await submit(hook);
    await waitFor(() => expect(document.activeElement).toBe(input));
  });

  it('al confirmar, lleva el foco al título del resultado', async () => {
    const heading = document.createElement('h2');
    heading.tabIndex = -1;
    document.body.append(heading);
    const hook = render(
      { status: 'confirmed', alreadyConfirmed: false },
      { form: noRef<HTMLFormElement>(), done: { current: heading } },
    );
    await submit(hook);
    await waitFor(() => expect(document.activeElement).toBe(heading));
  });
});
