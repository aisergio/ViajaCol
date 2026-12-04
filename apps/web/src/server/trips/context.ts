import { getCards, getDetail } from '@viajacol/content';
import {
  type EditionsResponse,
  type PublicEdition,
  overlapsTrip,
} from '@viajacol/contracts/fiestas';
import { type FestivalSuggestion, type TripView, dayCount, dayDate } from '@/domain/trip';
import { formatDateRange, monthsLabel } from '@viajacol/shell/lib/dates';

/** Meses (1 a 12) que toca el viaje, en orden. */
export function tripMonths(startDate: string, endDate: string): number[] {
  const months = new Set<number>();
  for (let day = 0; day < dayCount(startDate, endDate); day++) {
    months.add(Number(dayDate(startDate, day).slice(5, 7)));
  }
  return [...months];
}

/** La primera edición de cada fiesta que se cruza con el viaje. */
function editionsDuring(
  trip: Pick<TripView, 'startDate' | 'endDate'>,
  editions: readonly PublicEdition[],
): Map<string, PublicEdition> {
  const byFestival = new Map<string, PublicEdition>();
  for (const edition of editions) {
    if (overlapsTrip(edition, trip) && !byFestival.has(edition.festival)) {
      byFestival.set(edition.festival, edition);
    }
  }
  return byFestival;
}

/**
 * Fiestas del catálogo que ocurren durante el viaje (spec 007 US7; spec 005 US5, research D-09). Con
 * las ediciones de la tabla se compara por fechas exactas, en orden de inicio. Sin ellas, o si el
 * viaje es posterior a los datos cargados, se compara por mes, como antes.
 */
export function festivalsForTrip(
  trip: Pick<TripView, 'startDate' | 'endDate'>,
  locale: 'es' | 'en',
  data: EditionsResponse | null = null,
): FestivalSuggestion[] {
  const exact = data !== null && data.coverageEnd !== null && trip.startDate <= data.coverageEnd;
  const during = exact ? editionsDuring(trip, data.editions) : new Map<string, PublicEdition>();
  const months = tripMonths(trip.startDate, trip.endDate);
  const cards = getCards('fiestas', locale).filter((card) =>
    exact ? during.has(card.slug) : card.months?.some((month) => months.includes(month)),
  );
  if (exact) {
    cards.sort((a, b) => during.get(a.slug)!.start.localeCompare(during.get(b.slug)!.start));
  }
  return cards.map((card) => {
    const detail = getDetail('fiestas', card.slug, locale);
    const edition = during.get(card.slug);
    return {
      slug: card.slug,
      name: card.name,
      when: edition
        ? formatDateRange(edition.start, edition.end, locale)
        : (detail?.when ?? monthsLabel(card.months ?? [], locale)),
      ref: {
        name: card.name,
        href: `/fiestas/${card.slug}`,
        place: card.place,
        coords: detail?.coords ?? null,
      },
    };
  });
}
