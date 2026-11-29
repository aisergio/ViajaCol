import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SignUpConfirmation } from '@/server/application/account/ports';
import { type ConfirmFormState, confirmarCuenta } from './actions';

const confirmation: SignUpConfirmation = { confirm: vi.fn(), resendCode: vi.fn() };
const getSessionUser = vi.fn();

vi.mock('@/server/account-services', () => ({
  getAccountServices: async () => ({ confirmation }),
}));
vi.mock('@/server/auth/session', () => ({ getSessionUser: () => getSessionUser() }));

const IDLE: ConfirmFormState = { status: 'idle' };
const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
};

describe('confirmarCuenta', () => {
  beforeEach(() => {
    vi.mocked(confirmation.confirm).mockReset();
    vi.mocked(confirmation.resendCode).mockReset();
    getSessionUser.mockReset();
  });

  it('confirma la cuenta sin pedir sesión: quien se registra todavía no la tiene', async () => {
    vi.mocked(confirmation.confirm).mockResolvedValue('confirmed');
    await expect(
      confirmarCuenta(IDLE, form({ correo: 'Ana@Example.com', codigo: '469120' })),
    ).resolves.toEqual({ status: 'confirmed', alreadyConfirmed: false });
    expect(confirmation.confirm).toHaveBeenCalledWith('ana@example.com', '469120');
    expect(getSessionUser).not.toHaveBeenCalled();
  });

  it('si ya estaba confirmada, lo dice', async () => {
    vi.mocked(confirmation.confirm).mockResolvedValue('already-confirmed');
    await expect(
      confirmarCuenta(IDLE, form({ correo: 'ana@example.com', codigo: '469120' })),
    ).resolves.toEqual({ status: 'confirmed', alreadyConfirmed: true });
  });

  it('ante un dato inválido conserva lo escrito y no llama al proveedor', async () => {
    await expect(
      confirmarCuenta(IDLE, form({ correo: 'ana@example.com', codigo: '12ab' })),
    ).resolves.toEqual({
      status: 'error',
      error: 'codigo-invalido',
      email: 'ana@example.com',
      code: '12ab',
    });
    expect(confirmation.confirm).not.toHaveBeenCalled();
  });

  it('ante un código equivocado conserva el correo y vacía el código', async () => {
    vi.mocked(confirmation.confirm).mockResolvedValue('codigo-incorrecto');
    await expect(
      confirmarCuenta(IDLE, form({ correo: ' ana@example.com ', codigo: '111111' })),
    ).resolves.toEqual({
      status: 'error',
      error: 'codigo-incorrecto',
      email: 'ana@example.com',
      code: '',
    });
  });

  it('«Enviar un código nuevo» no exige el código y conserva el correo', async () => {
    vi.mocked(confirmation.resendCode).mockResolvedValue({
      status: 'sent',
      destination: 'a***@e***',
    });
    await expect(
      confirmarCuenta(IDLE, form({ correo: 'ana@example.com', codigo: '', intencion: 'reenviar' })),
    ).resolves.toEqual({ status: 'code-sent', email: 'ana@example.com', destination: 'a***@e***' });
    expect(confirmation.resendCode).toHaveBeenCalledWith('ana@example.com');
    expect(confirmation.confirm).not.toHaveBeenCalled();
  });

  it('al pedir un código para una cuenta ya confirmada, lo dice', async () => {
    vi.mocked(confirmation.resendCode).mockResolvedValue({ status: 'already-confirmed' });
    await expect(
      confirmarCuenta(IDLE, form({ correo: 'ana@example.com', intencion: 'reenviar' })),
    ).resolves.toEqual({ status: 'confirmed', alreadyConfirmed: true });
  });

  it('al pedir un código con un correo inválido, marca el correo', async () => {
    await expect(
      confirmarCuenta(IDLE, form({ correo: 'ana@', intencion: 'reenviar' })),
    ).resolves.toEqual({ status: 'error', error: 'correo-invalido', email: 'ana@', code: '' });
    expect(confirmation.resendCode).not.toHaveBeenCalled();
  });

  it('si el proveedor falla, avisa sin perder lo escrito ni registrar el correo', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(confirmation.confirm).mockRejectedValue(
      Object.assign(new Error('Unable to verify secret hash'), { name: 'NotAuthorizedException' }),
    );
    await expect(
      confirmarCuenta(IDLE, form({ correo: 'ana@example.com', codigo: '469120' })),
    ).resolves.toEqual({
      status: 'error',
      error: 'no-disponible',
      email: 'ana@example.com',
      code: '469120',
    });
    expect(JSON.stringify(log.mock.calls)).not.toContain('ana@example.com');
    log.mockRestore();
  });

  it('no devuelve entradas enormes', async () => {
    const state = await confirmarCuenta(
      IDLE,
      form({ correo: `${'a'.repeat(500)}@example.com`, codigo: '9'.repeat(100) }),
    );
    expect(state).toMatchObject({ status: 'error', error: 'correo-invalido' });
    if (state.status !== 'error') throw new Error('se esperaba un error');
    expect(state.email.length).toBeLessThanOrEqual(254);
    expect(state.code.length).toBeLessThanOrEqual(12);
  });
});
