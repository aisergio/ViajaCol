import {
  type EditionsResponse,
  type PublicEdition,
  overlapsTrip,
  suggestedTripDay,
} from '@viajacol/contracts/fiestas';

/** Cuántas fiestas caben en la tarjeta; las demás quedan en el calendario. */
export const FESTIVALS_SHOWN = 4;

export interface FestivalName {
  name: string;
  place: string | null;
}

/** Nombre y lugar de cada fiesta del catálogo, por slug (los pasa la página estática). */
export type FestivalNames = Readonly<Record<string, FestivalName>>;

export interface FestivalInDates {
  slug: string;
  name: string;
  place: string | null;
  start: string;
  end: string;
  estimated: boolean;
  /** Día del viaje (desde 0) en que conviene agregarla. */
  day: number;
}

export type FestivalsInDates =
  | { status: 'list'; festivals: FestivalInDates[]; total: number }
  | { status: 'none' }
  | { status: 'beyond' };

type TripDates = { startDate: string; endDate: string };

/**
 * «Fiestas en tus fechas» (spec 010, US2; research D-04). Usa la regla de cruce de la spec 005: la
 * primera edición de cada fiesta que comparte al menos un día con el viaje, en orden de inicio. Si el
 * viaje empieza después de los datos cargados, no inventa coincidencias por mes: responde `beyond`.
 */
export function festivalsInDates(
  trip: TripDates,
  data: EditionsResponse,
  names: FestivalNames,
): FestivalsInDates {
  if (data.coverageEnd === null || trip.startDate > data.coverageEnd) return { status: 'beyond' };
  const first = new Map<string, PublicEdition>();
  const byStart = [...data.editions].sort(
    (a, b) => a.start.localeCompare(b.start) || a.festival.localeCompare(b.festival),
  );
  for (const edition of byStart) {
    if (!names[edition.festival] || first.has(edition.festival)) continue;
    if (overlapsTrip(edition, trip)) first.set(edition.festival, edition);
  }
  const festivals = [...first.values()].map((edition) => ({
    slug: edition.festival,
    name: names[edition.festival]!.name,
    place: names[edition.festival]!.place,
    start: edition.start,
    end: edition.end,
    estimated: edition.status === 'estimated',
    day: suggestedTripDay(edition, trip) ?? 0,
  }));
  if (festivals.length === 0) return { status: 'none' };
  return {
    status: 'list',
    festivals: festivals.slice(0, FESTIVALS_SHOWN),
    total: festivals.length,
  };
}
