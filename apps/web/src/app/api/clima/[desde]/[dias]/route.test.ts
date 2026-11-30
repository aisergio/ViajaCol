// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const climateFor = vi.fn();
vi.mock('@/server/recommender/climate', () => ({ climateFor }));

const { GET } = await import('./route');

const call = (desde: string, dias: string) =>
  GET(new Request(`http://localhost/api/clima/${desde}/${dias}`), {
    params: Promise.resolve({ desde, dias }),
  });

describe('GET /api/clima/{desde}/{dias}', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-30T15:00:00.000Z'));
    climateFor.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it('responde el pronóstico con una hora de caché en CloudFront', async () => {
    climateFor.mockResolvedValue({
      mode: 'forecast',
      from: '2026-12-05',
      to: '2026-12-11',
      places: [],
    });
    const response = await call('2026-12-05', '7');
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('public, max-age=600, s-maxage=3600');
    expect(climateFor).toHaveBeenCalledWith('2026-12-05', 7);
  });

  it('responde el clima típico con un día de caché', async () => {
    climateFor.mockResolvedValue({
      mode: 'typical',
      from: '2027-03-01',
      to: '2027-03-31',
      places: [],
    });
    const response = await call('2027-03-10', '14');
    expect(response.headers.get('cache-control')).toBe('public, max-age=3600, s-maxage=86400');
  });

  it.each([
    ['2026-11-29', '7', 'desde'],
    ['2026-02-31', '7', 'desde'],
    ['30-11-2026', '7', 'desde'],
    ['2027-12-31', '7', 'desde'],
    ['2026-12-05', '0', 'dias'],
    ['2026-12-05', '22', 'dias'],
    ['2026-12-05', '7.5', 'dias'],
  ])('rechaza %s / %s con 400 y sin caché', async (desde, dias, error) => {
    const response = await call(desde, dias);
    expect(response.status).toBe(400);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({ error });
    expect(climateFor).not.toHaveBeenCalled();
  });

  it('responde 503 sin caché si Open-Meteo falla', async () => {
    climateFor.mockRejectedValue(new Error('Open-Meteo respondió 500'));
    const response = await call('2026-12-05', '7');
    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({ error: 'unavailable' });
  });
});
