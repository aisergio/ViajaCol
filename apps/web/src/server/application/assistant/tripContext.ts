import { KIND_TO_CATEGORY, type CatalogKind } from '@viajacol/contracts/mi-viaje';
import { getCards, getRegionName } from '@viajacol/content';
import type { RegionSlug } from '@viajacol/content/constants';
import type { Trip } from '@/domain/trip';
import type { TripContextData } from './askAssistant';
import type { Locale } from './candidates';

const MAX_TRIPS = 3;
const MAX_ITEMS = 10;
const CATALOG_KINDS = Object.keys(KIND_TO_CATEGORY) as CatalogKind[];

let regionIndex: Map<string, RegionSlug> | undefined;

/** Región de cada ficha del catálogo (`tipo/slug`), calculada una vez. */
function regionOf(kind: string, slug: string | null): RegionSlug | null {
  if (!slug || !(CATALOG_KINDS as string[]).includes(kind)) return null;
  regionIndex ??= new Map(
    CATALOG_KINDS.flatMap((itemKind) =>
      getCards(KIND_TO_CATEGORY[itemKind], 'es').flatMap((card) =>
        card.region ? [[`${itemKind}/${card.slug}`, card.region] as const] : [],
      ),
    ),
  );
  return regionIndex.get(`${kind}/${slug}`) ?? null;
}

/**
 * Contexto de los viajes para el asistente (spec 012, US2; research D-09; data-model.md: TripContext). Toma
 * hasta 3 viajes, primero los que no han terminado, con su nombre, fechas, regiones y hasta 10 elementos del
 * catálogo. Nunca incluye el correo ni el nombre de la persona: el `Trip` no los tiene y aquí no se agregan.
 */
export function buildTripContext(
  trips: readonly Trip[],
  today: string,
  locale: Locale,
): TripContextData {
  const upcoming = trips
    .filter((trip) => trip.endDate >= today)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const past = trips
    .filter((trip) => trip.endDate < today)
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
  const chosen = [...upcoming, ...past].slice(0, MAX_TRIPS);

  const summaries = chosen.map((trip) => {
    const catalogItems = trip.items.filter((item) => item.slug && item.kind !== 'nota');
    const regions = [
      ...new Set(
        catalogItems
          .map((item) => regionOf(item.kind, item.slug))
          .filter((region): region is RegionSlug => region !== null),
      ),
    ];
    return {
      regions,
      prompt: {
        name: trip.name,
        start: trip.startDate || null,
        end: trip.endDate || null,
        regions: regions.map((region) => getRegionName(region, locale)),
        items: catalogItems.slice(0, MAX_ITEMS).map((item) => item.title),
      },
      trip,
    };
  });

  const primary = summaries.find((summary) => summary.trip.endDate >= today) ?? null;
  return {
    prompt: summaries.map((summary) => summary.prompt),
    hint: primary
      ? {
          regions: primary.regions,
          startDate: primary.trip.startDate,
          endDate: primary.trip.endDate,
        }
      : null,
  };
}

/** Solo para pruebas. */
export function resetTripContextCache() {
  regionIndex = undefined;
}
