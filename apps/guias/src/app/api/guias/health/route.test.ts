import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET, POST } from './route';

afterEach(() => vi.unstubAllEnvs());

describe('GET/POST /api/guias/health', () => {
  it('devuelve la zona y el commit publicado, sin caché', async () => {
    vi.stubEnv('ZONE', 'guias');
    vi.stubEnv('APP_VERSION', 'abc123');
    const response = GET();
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({ status: 'ok', zone: 'guias', version: 'abc123' });
  });

  it('cuenta los bytes del cuerpo recibido y, sin variables, dice que es la zona guias', async () => {
    const response = await POST(new Request('http://x/', { method: 'POST', body: 'viajacol' }));
    expect(await response.json()).toMatchObject({ zone: 'guias', received: 8 });
  });
});
