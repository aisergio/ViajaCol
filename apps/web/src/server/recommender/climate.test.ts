import { beforeEach, describe, expect, it } from 'vitest';
import { type Fetcher, clearWeatherCache } from '@/server/trips/weather';
import { type ClimatePlace, climateFor, climatePlaces } from './climate';

// 30 de noviembre de 2026 en Colombia.
const now = new Date('2026-11-30T15:00:00.000Z');
const places: ClimatePlace[] = [
  { key: 'sitios/costa', name: 'costa', coords: [10.4, -75.5] },
  { key: 'sitios/paramo', name: 'paramo', coords: [4.6, -74.1] },
];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function recorder(answer: (url: string) => Response): { calls: string[]; fetcher: Fetcher } {
  const calls: string[] = [];
  return {
    calls,
    fetcher: async (url) => {
      calls.push(url);
      return answer(url);
    },
  };
}

const forecastBody = [
  {
    daily: {
      time: ['2026-12-05', '2026-12-06'],
      temperature_2m_max: [31, 33],
      temperature_2m_min: [24, 25],
      precipitation_probability_max: [20, 60],
    },
  },
  {
    daily: {
      time: ['2026-12-05', '2026-12-06'],
      temperature_2m_max: [18, null],
      temperature_2m_min: [8, 9],
      precipitation_probability_max: [70, 40],
    },
  },
];

/** Un mes de clima típico para los dos lugares, con el año que pide la URL. */
function climateBody(url: string) {
  const year = /start_date=(\d{4})/.exec(url)?.[1] ?? '2000';
  const time = [`${year}-03-01`, `${year}-03-02`];
  return [
    {
      daily: {
        time,
        temperature_2m_max: [30, 32],
        temperature_2m_min: [22, 24],
        precipitation_sum: [0, 5],
      },
    },
    {
      daily: {
        time,
        temperature_2m_max: [19, 21],
        temperature_2m_min: [9, 11],
        precipitation_sum: [2, 0],
      },
    },
  ];
}

describe('climateFor', () => {
  beforeEach(() => clearWeatherCache());

  it('usa el pronóstico si el viaje empieza en 16 días o menos, en una sola consulta', async () => {
    const { calls, fetcher } = recorder(() => json(forecastBody));
    const result = await climateFor('2026-12-05', 2, now, fetcher, places);

    expect(result).toMatchObject({
      mode: 'forecast',
      from: '2026-12-05',
      to: '2026-12-06',
      source: 'Open-Meteo (CC BY 4.0)',
    });
    expect(result.places).toEqual([
      { key: 'sitios/costa', max: 32, min: 25, rain: 60, rainyDays: null },
      { key: 'sitios/paramo', max: 18, min: 9, rain: 70, rainyDays: null },
    ]);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain('https://api.open-meteo.com/v1/forecast?');
    expect(calls[0]).toContain('latitude=10.400%2C4.600');
    expect(calls[0]).toContain('start_date=2026-12-05&end_date=2026-12-06');
  });

  it('corta el pronóstico en el día 16 desde hoy', async () => {
    const { calls, fetcher } = recorder(() => json(forecastBody));
    const result = await climateFor('2026-12-14', 7, now, fetcher, places);
    expect(result.to).toBe('2026-12-15');
    expect(calls[0]).toContain('end_date=2026-12-15');
  });

  it('usa el clima típico del mes de inicio: un mes en cada uno de los tres años anteriores', async () => {
    const { calls, fetcher } = recorder((url) => json(climateBody(url)));
    const result = await climateFor('2027-03-10', 7, now, fetcher, places);

    expect(result).toMatchObject({ mode: 'typical', from: '2027-03-01', to: '2027-03-31' });
    expect(result.places).toEqual([
      { key: 'sitios/costa', max: 31, min: 23, rain: null, rainyDays: 1 },
      { key: 'sitios/paramo', max: 20, min: 10, rain: null, rainyDays: 1 },
    ]);
    expect(calls).toHaveLength(3);
    for (const [index, year] of ['2026', '2025', '2024'].entries()) {
      expect(calls[index]).toContain('https://climate-api.open-meteo.com/v1/climate?');
      expect(calls[index]).toContain('models=MRI_AGCM3_2_S');
      expect(calls[index]).toContain(`start_date=${year}-03-01&end_date=${year}-03-31`);
    }
  });

  it('deja fuera los lugares sin datos', async () => {
    const empty = structuredClone(forecastBody);
    empty[1]!.daily.temperature_2m_max = [null, null];
    const { fetcher } = recorder(() => json(empty));
    const result = await climateFor('2026-12-05', 2, now, fetcher, places);
    expect(result.places.map((place) => place.key)).toEqual(['sitios/costa']);
  });

  it('falla si Open-Meteo responde con error', async () => {
    const { fetcher } = recorder(() => json({ error: true }, 500));
    await expect(climateFor('2026-12-05', 2, now, fetcher, places)).rejects.toThrow('500');
  });
});

describe('climatePlaces', () => {
  it('son los sitios y las experiencias del catálogo, todos con coordenadas', () => {
    const list = climatePlaces();
    expect(list).toHaveLength(42);
    expect(list.every((place) => /^(sitios|experiencias)\//.test(place.key))).toBe(true);
    expect(list.every((place) => place.coords.length === 2)).toBe(true);
  });
});
