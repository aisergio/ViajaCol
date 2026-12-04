import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadEditions, resetFiestasClient } from './fiestas-client';

const URL = 'https://ejemplo.test/ViajaCol/api/fiestas';
const valid = { coverageEnd: '2027-12-31', editions: [] };
const respond = (status: number, body: unknown) =>
  vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
    async () => new Response(JSON.stringify(body), { status }),
  );

beforeEach(() => {
  resetFiestasClient();
  vi.stubEnv('FIESTAS_API_URL', URL);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('cliente del contrato fiestas v1 (zona web)', () => {
  it('pide la API pública y la guarda una hora en memoria', async () => {
    const fetchMock = respond(200, valid);
    vi.stubGlobal('fetch', fetchMock);
    expect(await loadEditions(0)).toEqual(valid);
    expect(await loadEditions(59 * 60_000)).toEqual(valid);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(URL);
    await loadEditions(61 * 60_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('devuelve null si la API falla y vuelve a intentar la próxima vez', async () => {
    const failing = respond(503, { error: 'unavailable' });
    vi.stubGlobal('fetch', failing);
    expect(await loadEditions(0)).toBeNull();
    expect(await loadEditions(1)).toBeNull();
    expect(failing).toHaveBeenCalledTimes(2);
  });

  it('devuelve null si la respuesta no cumple el contrato', async () => {
    vi.stubGlobal('fetch', respond(200, { editions: 'no' }));
    expect(await loadEditions(0)).toBeNull();
  });

  it('no espera más del tiempo máximo', async () => {
    const hanging = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('abortado')));
        }),
    );
    vi.stubGlobal('fetch', hanging);
    expect(await loadEditions(0, 20)).toBeNull();
  });

  it('sin FIESTAS_API_URL no llama a nadie', async () => {
    vi.stubEnv('FIESTAS_API_URL', '');
    const fetchMock = respond(200, valid);
    vi.stubGlobal('fetch', fetchMock);
    expect(await loadEditions(0)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
