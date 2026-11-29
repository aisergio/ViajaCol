import { describe, expect, it, vi } from 'vitest';
import { confirmAccount, resendConfirmationCode } from './confirmation';
import type { ConfirmOutcome, ResendOutcome, SignUpConfirmation } from './ports';

function fakePort(
  confirm: ConfirmOutcome = 'confirmed',
  resend: ResendOutcome = { status: 'sent', destination: 'a***@e***' },
): SignUpConfirmation {
  return {
    confirm: vi.fn(async () => confirm),
    resendCode: vi.fn(async () => resend),
  };
}

const longEmail = `${'a'.repeat(250)}@example.com`;

describe('confirmAccount', () => {
  it('confirma con el correo normalizado y el código sin espacios', async () => {
    const port = fakePort();
    await expect(confirmAccount(port, '  Ana@Example.COM ', ' 469 120 ')).resolves.toEqual({
      status: 'confirmed',
      alreadyConfirmed: false,
    });
    expect(port.confirm).toHaveBeenCalledWith('ana@example.com', '469120');
  });

  it('una cuenta que ya estaba confirmada también termina bien', async () => {
    const port = fakePort('already-confirmed');
    await expect(confirmAccount(port, 'ana@example.com', '469120')).resolves.toEqual({
      status: 'confirmed',
      alreadyConfirmed: true,
    });
  });

  it.each([[''], ['ana'], ['ana@'], ['ana @example.com'], [longEmail], [null], [42]])(
    'rechaza el correo %j sin llamar al proveedor',
    async (email) => {
      const port = fakePort();
      await expect(confirmAccount(port, email, '469120')).resolves.toEqual({
        status: 'error',
        error: 'correo-invalido',
      });
      expect(port.confirm).not.toHaveBeenCalled();
    },
  );

  it.each([[''], ['12345'], ['1234567'], ['12a456'], ['４６９１２０'], [null]])(
    'rechaza el código %j sin llamar al proveedor',
    async (code) => {
      const port = fakePort();
      await expect(confirmAccount(port, 'ana@example.com', code)).resolves.toEqual({
        status: 'error',
        error: 'codigo-invalido',
      });
      expect(port.confirm).not.toHaveBeenCalled();
    },
  );

  it.each(['codigo-incorrecto', 'codigo-vencido', 'demasiados-intentos'] as const)(
    'devuelve «%s» cuando el proveedor lo informa',
    async (outcome) => {
      await expect(confirmAccount(fakePort(outcome), 'ana@example.com', '469120')).resolves.toEqual(
        { status: 'error', error: outcome },
      );
    },
  );

  it('deja pasar los fallos inesperados del proveedor', async () => {
    const port = fakePort();
    vi.mocked(port.confirm).mockRejectedValueOnce(new Error('caído'));
    await expect(confirmAccount(port, 'ana@example.com', '469120')).rejects.toThrow('caído');
  });
});

describe('resendConfirmationCode', () => {
  it('pide el código con el correo normalizado y devuelve el destino enmascarado', async () => {
    const port = fakePort();
    await expect(resendConfirmationCode(port, ' Ana@Example.com')).resolves.toEqual({
      status: 'sent',
      destination: 'a***@e***',
    });
    expect(port.resendCode).toHaveBeenCalledWith('ana@example.com');
  });

  it.each([[''], ['ana@'], [longEmail], [null]])(
    'rechaza el correo %j sin llamar al proveedor',
    async (email) => {
      const port = fakePort();
      await expect(resendConfirmationCode(port, email)).resolves.toEqual({
        status: 'error',
        error: 'correo-invalido',
      });
      expect(port.resendCode).not.toHaveBeenCalled();
    },
  );

  it('una cuenta ya confirmada no necesita código', async () => {
    const port = fakePort('confirmed', { status: 'already-confirmed' });
    await expect(resendConfirmationCode(port, 'ana@example.com')).resolves.toEqual({
      status: 'already-confirmed',
    });
  });

  it('informa cuando el proveedor limita los envíos', async () => {
    const port = fakePort('confirmed', { status: 'demasiados-intentos' });
    await expect(resendConfirmationCode(port, 'ana@example.com')).resolves.toEqual({
      status: 'error',
      error: 'demasiados-intentos',
    });
  });
});
