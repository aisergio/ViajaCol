import type { RegionSlug } from '@viajacol/content/constants';
import type { PublicEdition } from '@viajacol/contracts/fiestas';
import { dayDate } from '@/domain/trip';
import type { ClimateData, PlaceClimate } from './climateQuery';

/**
 * Reglas del recomendador (spec 009, research D-04 y D-05). Funciones puras: no conocen React ni la
 * red, así que se prueban solas. Los empates se rompen por el identificador al elegir y por el nombre
 * al mostrar: así el idioma cambia el orden, pero no qué se sugiere.
 */
export const CLIMATE_PREFERENCES = ['calido', 'templado', 'frio', 'igual'] as const;
export type ClimatePreference = (typeof CLIMATE_PREFERENCES)[number];
export type ThermalFloor = Exclude<ClimatePreference, 'igual'>;
export const THERMAL_FLOORS: readonly ThermalFloor[] = ['calido', 'templado', 'frio'];

export const INTERESTS = ['naturaleza', 'cultura', 'fiestas', 'comida', 'experiencias'] as const;
export type Interest = (typeof INTERESTS)[number];

export const DURATIONS = [3, 7, 14] as const;
export type Duration = (typeof DURATIONS)[number];

export type Preferences = {
  start: string;
  climate: ClimatePreference;
  interests: readonly Interest[];
  days: Duration;
};

/** Sitio o experiencia del catálogo, tal como llega de la página. */
export type RecommenderPlace = {
  key: string;
  category: 'sitios' | 'experiencias';
  slug: string;
  name: string;
  region: RegionSlug;
  regionName: string;
  place: string | null;
  kind: string | null;
};
export type RecommenderFestival = {
  slug: string;
  name: string;
  region: RegionSlug;
  regionName: string;
  place: string | null;
};
export type RecommenderDish = { slug: string; name: string; region: RegionSlug };
export type RecommenderCatalog = {
  places: readonly RecommenderPlace[];
  festivals: readonly RecommenderFestival[];
  dishes: readonly RecommenderDish[];
};

export type PlaceSuggestion = RecommenderPlace & {
  climate: PlaceClimate | null;
  floor: ThermalFloor | null;
  score: number;
};
export type FestivalSuggestion = RecommenderFestival & { edition: PublicEdition };
export type RegionSuggestion = {
  region: RegionSlug;
  regionName: string;
  /**
   * Máxima y mínima: promedio de sus lugares sugeridos. `rain` (pronóstico): la probabilidad más alta
   * entre ellos, porque se dice «lluvia de hasta…». `rainyDays` (clima típico): el promedio.
   */
  climate: {
    max: number;
    min: number;
    floor: ThermalFloor;
    rain: number | null;
    rainyDays: number | null;
  } | null;
  places: PlaceSuggestion[];
  festivals: FestivalSuggestion[];
  dishes: RecommenderDish[];
  score: number;
};
export type Recommendation = {
  start: string;
  end: string;
  regions: RegionSuggestion[];
  /** `false` si se pidió un clima y ningún lugar sugerido lo tiene (caso límite de la spec). */
  exactClimate: boolean;
};

/** Pisos térmicos por temperatura media (research D-04). */
export function thermalFloor(max: number, min: number): ThermalFloor {
  const mean = (max + min) / 2;
  if (mean >= 24) return 'calido';
  if (mean >= 17) return 'templado';
  return 'frio';
}

/** Cuántos lugares caen en cada piso térmico con el clima de esas fechas (paso 2, FR-003). */
export function floorCounts(climate: ClimateData | null): Record<ThermalFloor, number> | null {
  if (!climate) return null;
  const counts: Record<ThermalFloor, number> = { calido: 0, templado: 0, frio: 0 };
  for (const place of climate.places) counts[thermalFloor(place.max, place.min)] += 1;
  return counts;
}

/** Último día del viaje. */
export const tripEnd = (start: string, days: number) => dayDate(start, days - 1);

export const REGIONS_BY_DAYS: Record<Duration, number> = { 3: 1, 7: 2, 14: 3 };
const PLACES_BY_DAYS: Record<Duration, number> = { 3: 3, 7: 4, 14: 4 };
const FESTIVALS_PER_REGION = 3;
const DISHES_PER_REGION = 2;
const NATURE_KINDS = new Set(['naturaleza', 'playa', 'parque']);
const CULTURE_KINDS = new Set(['historia', 'cultura', 'ciudad', 'arqueologia']);

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'es');
/** Identificadores ASCII: comparación por código, igual en cualquier idioma y entorno. */
const compareIds = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const bySlug = (a: { slug: string }, b: { slug: string }) => compareIds(a.slug, b.slug);
const average = (values: readonly number[]) =>
  Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
const present = (values: readonly (number | null)[]) =>
  values.filter((value): value is number => value !== null);

function matchesInterest(place: RecommenderPlace, interests: readonly Interest[]): boolean {
  if (place.category === 'experiencias') return interests.includes('experiencias');
  if (place.kind && NATURE_KINDS.has(place.kind)) return interests.includes('naturaleza');
  if (place.kind && CULTURE_KINDS.has(place.kind)) return interests.includes('cultura');
  return false;
}

function climateScore(floor: ThermalFloor | null, wanted: ClimatePreference): number {
  if (wanted === 'igual' || floor === null) return 0;
  const distance = Math.abs(THERMAL_FLOORS.indexOf(floor) - THERMAL_FLOORS.indexOf(wanted));
  return distance === 0 ? 3 : distance === 1 ? 1 : 0;
}

export function recommend(
  preferences: Preferences,
  catalog: RecommenderCatalog,
  climate: ClimateData | null,
  editions: readonly PublicEdition[],
): Recommendation {
  const { start, days, interests } = preferences;
  const end = tripEnd(start, days);
  const climateByKey = new Map((climate?.places ?? []).map((place) => [place.key, place]));

  const festivalsBySlug = new Map(catalog.festivals.map((festival) => [festival.slug, festival]));
  const inWindow = editions
    .filter((edition) => edition.start <= end && edition.end >= start)
    .flatMap((edition) => {
      const festival = festivalsBySlug.get(edition.festival);
      return festival ? [{ ...festival, edition }] : [];
    })
    .sort((a, b) => compareIds(a.edition.start, b.edition.start) || bySlug(a, b));

  const scored: PlaceSuggestion[] = catalog.places.map((place) => {
    const placeClimate = climateByKey.get(place.key) ?? null;
    const floor = placeClimate ? thermalFloor(placeClimate.max, placeClimate.min) : null;
    const score =
      climateScore(floor, preferences.climate) + (matchesInterest(place, interests) ? 2 : 0);
    return { ...place, climate: placeClimate, floor, score };
  });

  const regions = [...new Set(scored.map((place) => place.region))].map((region) => {
    const places = scored
      .filter((place) => place.region === region)
      .sort((a, b) => b.score - a.score || compareIds(a.key, b.key))
      .slice(0, PLACES_BY_DAYS[days])
      .sort((a, b) => b.score - a.score || byName(a, b));
    const festivals = inWindow.filter((festival) => festival.region === region);
    const withClimate = places.flatMap((place) => (place.climate ? [place.climate] : []));
    const rains = present(withClimate.map((value) => value.rain));
    const rainyDays = present(withClimate.map((value) => value.rainyDays));
    const max = withClimate.length ? average(withClimate.map((value) => value.max)) : null;
    const min = withClimate.length ? average(withClimate.map((value) => value.min)) : null;
    return {
      region,
      regionName: places[0]?.regionName ?? region,
      climate:
        max !== null && min !== null
          ? {
              max,
              min,
              floor: thermalFloor(max, min),
              rain: rains.length ? Math.max(...rains) : null,
              rainyDays: rainyDays.length ? average(rainyDays) : null,
            }
          : null,
      places,
      festivals: festivals.slice(0, FESTIVALS_PER_REGION),
      dishes: interests.includes('comida')
        ? catalog.dishes
            .filter((dish) => dish.region === region)
            .sort(bySlug)
            .slice(0, DISHES_PER_REGION)
            .sort(byName)
        : [],
      score:
        places.reduce((sum, place) => sum + place.score, 0) +
        (interests.includes('fiestas') ? 2 * festivals.length : 0),
    } satisfies RegionSuggestion;
  });

  const chosen = regions
    .sort((a, b) => b.score - a.score || compareIds(a.region, b.region))
    .slice(0, REGIONS_BY_DAYS[days]);
  const climateApplied = climate !== null && preferences.climate !== 'igual';
  const exactClimate =
    !climateApplied ||
    chosen.some((region) => region.places.some((place) => place.floor === preferences.climate));
  return { start, end, regions: chosen, exactClimate };
}
