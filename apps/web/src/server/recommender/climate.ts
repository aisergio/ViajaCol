import 'server-only';
import { catalog } from '@viajacol/content';
import { dayDate } from '@/domain/trip';
import { todayInColombia } from '@viajacol/shell/lib/dates';
import {
  CLIMATE_MODEL,
  FORECAST_DAYS,
  RAINY_DAY_MM,
  type Fetcher,
  type WeatherPlace,
  average,
  dailyFor,
  present,
} from '@/server/trips/weather';

/**
 * Clima de los lugares del catálogo para el recomendador (spec 009, research D-01 y D-03), con los
 * ayudantes del clima de «Mi viaje» (caché de una hora en memoria, límite de 3 s y varias coordenadas
 * por consulta):
 * - si el viaje empieza en 16 días o menos, el pronóstico de sus días dentro de esos 16;
 * - si empieza después, el clima típico del mes de inicio: ese mes en cada uno de los tres años
 *   anteriores, en tres consultas en paralelo.
 * Si Open-Meteo falla, la promesa se rechaza y la ruta responde 503.
 */
export const CLIMATE_SOURCE = 'Open-Meteo (CC BY 4.0)';
const TYPICAL_YEARS = 3;

export interface ClimatePlace extends WeatherPlace {
  /** `sitios/{slug}` o `experiencias/{slug}`. */
  key: string;
}
export interface PlaceClimate {
  key: string;
  max: number;
  min: number;
  /** Pronóstico: probabilidad máxima de lluvia (%). */
  rain: number | null;
  /** Clima típico: días del mes con 1 mm de lluvia o más. */
  rainyDays: number | null;
}
export interface ClimateResult {
  mode: 'forecast' | 'typical';
  from: string;
  to: string;
  places: PlaceClimate[];
  source: string;
}

/** Los sitios y las experiencias tienen coordenadas; las fiestas y los platos se ubican por región. */
export function climatePlaces(): ClimatePlace[] {
  return [
    ...catalog.sitios.map((site) => ({
      key: `sitios/${site.slug}`,
      name: site.slug,
      coords: site.coords,
    })),
    ...catalog.experiencias.map((experience) => ({
      key: `experiencias/${experience.slug}`,
      name: experience.slug,
      coords: experience.coords,
    })),
  ];
}

const lastDayOfMonth = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();
const pad = (value: number) => String(value).padStart(2, '0');

function summary(
  key: string,
  max: number[],
  min: number[],
  rain: number | null,
  rainyDays: number | null,
): PlaceClimate | null {
  if (!max.length || !min.length) return null;
  return { key, max: Math.round(average(max)), min: Math.round(average(min)), rain, rainyDays };
}

export async function climateFor(
  start: string,
  days: number,
  now: Date = new Date(),
  fetcher: Fetcher = fetch,
  places: readonly ClimatePlace[] = climatePlaces(),
): Promise<ClimateResult> {
  const horizon = dayDate(todayInColombia(now), FORECAST_DAYS - 1);

  if (start <= horizon) {
    const end = dayDate(start, days - 1);
    const to = end < horizon ? end : horizon;
    const daily = await dailyFor(
      'https://api.open-meteo.com/v1/forecast',
      places,
      {
        daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max',
        timezone: 'America/Bogota',
        start_date: start,
        end_date: to,
      },
      fetcher,
      now.getTime(),
    );
    const list = places.flatMap((place, index) => {
      const data = daily[index];
      if (!data) return [];
      const rain = present(data.precipitation_probability_max ?? []);
      const value = summary(
        place.key,
        present(data.temperature_2m_max),
        present(data.temperature_2m_min),
        rain.length ? Math.max(...rain) : null,
        null,
      );
      return value ? [value] : [];
    });
    return { mode: 'forecast', from: start, to, places: list, source: CLIMATE_SOURCE };
  }

  const year = Number(start.slice(0, 4));
  const month = Number(start.slice(5, 7));
  const years = Array.from({ length: TYPICAL_YEARS }, (_, index) => year - 1 - index);
  const responses = await Promise.all(
    years.map((past) =>
      dailyFor(
        'https://climate-api.open-meteo.com/v1/climate',
        places,
        {
          models: CLIMATE_MODEL,
          daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum',
          start_date: `${past}-${pad(month)}-01`,
          end_date: `${past}-${pad(month)}-${pad(lastDayOfMonth(past, month))}`,
        },
        fetcher,
        now.getTime(),
      ),
    ),
  );
  const list = places.flatMap((place, index) => {
    const series = responses.map((daily) => daily[index]).filter((data) => data !== undefined);
    const rainy = series
      .flatMap((data) => present(data.precipitation_sum ?? []))
      .filter((value) => value >= RAINY_DAY_MM).length;
    const value = summary(
      place.key,
      series.flatMap((data) => present(data.temperature_2m_max)),
      series.flatMap((data) => present(data.temperature_2m_min)),
      null,
      series.length ? Math.round(rainy / series.length) : null,
    );
    return value ? [value] : [];
  });
  return {
    mode: 'typical',
    from: `${year}-${pad(month)}-01`,
    to: `${year}-${pad(month)}-${pad(lastDayOfMonth(year, month))}`,
    places: list,
    source: CLIMATE_SOURCE,
  };
}
