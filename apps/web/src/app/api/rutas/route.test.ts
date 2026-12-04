// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const loadRouteModes = vi.fn();
vi.mock('@viajacol/shell/server/route-modes/routeModes', () => ({ loadRouteModes }));

const { GET } = await import('./route');

describe('GET /api/rutas', () => {
  beforeEach(() => {
    loadRouteModes.mockReset();
    vi.unstubAllEnvs();
  });

  it('devuelve las rutas del build con la versión y caché de CloudFront hasta la próxima publicación', async () => {
    vi.stubEnv('APP_VERSION', 'abc1234');
    const routes = [
      {
        route: '/[locale]/calendario',
        kind: 'page',
        mode: 'isr',
        revalidate: 3600,
        prerendered: 2,
        firstLoadJs: 1,
      },
    ];
    loadRouteModes.mockResolvedValue(routes);
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('public, max-age=300, s-maxage=31536000');
    await expect(response.json()).resolves.toEqual({ version: 'abc1234', zone: 'web', routes });
  });

  it('sin manifiestos responde 503 sin caché', async () => {
    loadRouteModes.mockRejectedValue(new Error('ENOENT'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const response = await GET();
    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('no-store');
    await expect(response.json()).resolves.toEqual({ error: 'unavailable' });
    warn.mockRestore();
  });
});
