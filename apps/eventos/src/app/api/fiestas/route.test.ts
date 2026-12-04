// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';

const scanAll = vi.fn();
vi.mock('@/server/festival-services', () => ({
  getFestivalEditionsRepository: () => ({ scanAll }),
}));

const { GET } = await import('./route');

describe('GET /api/fiestas', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    scanAll.mockReset();
  });

  it('responde las ediciones con caché de CDN (SC-004, SC-006)', async () => {
    scanAll.mockResolvedValue([
      {
        festival: 'feria-de-cali',
        start: '2026-12-25',
        end: '2026-12-30',
        status: 'confirmed',
        source: 'https://example.org/feria',
      },
    ]);

    const response = await GET();

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe(
      'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
    );
    await expect(response.json()).resolves.toEqual({
      coverageEnd: '2026-12-31',
      editions: [
        {
          festival: 'feria-de-cali',
          start: '2026-12-25',
          end: '2026-12-30',
          status: 'confirmed',
          source: 'https://example.org/feria',
          note: null,
        },
      ],
    });
  });

  it('si la tabla falla responde 503 sin caché y registra solo el nombre del error', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    scanAll.mockRejectedValue(
      Object.assign(new Error('secreto'), { name: 'AccessDeniedException' }),
    );

    const response = await GET();

    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('no-store');
    await expect(response.json()).resolves.toEqual({ error: 'unavailable' });
    expect(log).toHaveBeenCalledWith(
      '[fiestas] no se pudieron leer las ediciones',
      'AccessDeniedException',
    );
  });
});
