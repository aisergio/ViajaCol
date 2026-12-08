import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadWorkersAiToken, PLACEHOLDER_TOKEN, resetTokenCache } from './token';

const PARAM = '/viajacol/web/workers-ai-token';

describe('token de Workers AI', () => {
  beforeEach(() => resetTokenCache());

  it('lee el parámetro de SSM y lo guarda 10 minutos', async () => {
    const fetcher = vi.fn(async () => ({ [PARAM]: 'valor' }));
    expect(await loadWorkersAiToken(PARAM, 'us-east-2', fetcher, 0)).toBe('valor');
    expect(await loadWorkersAiToken(PARAM, 'us-east-2', fetcher, 5 * 60_000)).toBe('valor');
    expect(fetcher).toHaveBeenCalledTimes(1);
    await loadWorkersAiToken(PARAM, 'us-east-2', fetcher, 11 * 60_000);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher).toHaveBeenCalledWith([PARAM], 'us-east-2');
  });

  it('trata el relleno, el vacío y los errores como sin token', async () => {
    expect(
      await loadWorkersAiToken(
        PARAM,
        'r',
        vi.fn(async () => ({ [PARAM]: PLACEHOLDER_TOKEN })),
        0,
      ),
    ).toBeNull();
    resetTokenCache();
    expect(
      await loadWorkersAiToken(
        PARAM,
        'r',
        vi.fn(async () => ({})),
        0,
      ),
    ).toBeNull();
    resetTokenCache();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(
      await loadWorkersAiToken(
        PARAM,
        'r',
        vi.fn(async () => {
          throw new Error('sin permiso');
        }),
        0,
      ),
    ).toBeNull();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
