import type { RegionSlug } from '@viajacol/content/constants';
import type { PublicEdition } from '@viajacol/contracts/fiestas';
import { type CalendarFilters, hasCalendarFilters } from './filters';

/** Lo que el calendario necesita de cada fiesta del catálogo; llega en el HTML de la página. */
export type CalendarFestival = {
  slug: string;
  name: string;
  region: RegionSlug | null;
  regionName: string | null;
  place: string | null;
  unesco: boolean;
};

export type CalendarEntry = {
  edition: PublicEdition;
  festival: CalendarFestival;
  ongoing: boolean;
};

export type MonthStatus = 'events' | 'empty' | 'not-loaded';

export type CalendarMonth = {
  key: string;
  year: number;
  month: number;
  status: MonthStatus;
  entries: CalendarEntry[];
};

export type Calendar = { months: CalendarMonth[]; count: number; next: CalendarEntry | null };

export const WINDOW_MONTHS = 12;

/** Los doce meses desde el de `today` (research D-06): `{ key: 'AAAA-MM', year, month }`. */
export function monthWindow(today: string, size = WINDOW_MONTHS) {
  const [year, month] = today.split('-').map(Number) as [number, number];
  return Array.from({ length: size }, (_, offset) => {
    const index = month - 1 + offset;
    const y = year + Math.floor(index / 12);
    const m = (index % 12) + 1;
    return { key: `${y}-${String(m).padStart(2, '0')}`, year: y, month: m };
  });
}

function matches(festival: CalendarFestival, filters: CalendarFilters): boolean {
  if (filters.region && festival.region !== filters.region) return false;
  if (filters.unesco && !festival.unesco) return false;
  return true;
}

/**
 * Estado derivado del calendario (US1, US2): nadie lo cambia; se calcula con las ediciones, el
 * catálogo, la fecha de hoy en Colombia y los filtros de la URL.
 * - Una edición va en el mes en que empieza; si empezó antes de la ventana y sigue en curso, en el
 *   primer mes.
 * - Sin filtros se ven los doce meses; con filtros, solo los que tienen fiestas.
 */
export function buildCalendar(input: {
  editions: readonly PublicEdition[];
  coverageEnd: string | null;
  festivals: readonly CalendarFestival[];
  today: string;
  filters: CalendarFilters;
}): Calendar {
  const { editions, coverageEnd, festivals, today, filters } = input;
  const bySlug = new Map(festivals.map((festival) => [festival.slug, festival]));
  const window = monthWindow(today);
  const firstKey = window[0]!.key;
  const lastKey = window.at(-1)!.key;

  const groups = new Map<string, CalendarEntry[]>();
  for (const edition of editions) {
    const festival = bySlug.get(edition.festival);
    if (!festival || edition.end < today || !matches(festival, filters)) continue;
    const startKey = edition.start.slice(0, 7);
    const key = startKey < firstKey ? firstKey : startKey;
    if (key > lastKey) continue;
    const entries = groups.get(key) ?? [];
    entries.push({ edition, festival, ongoing: edition.start <= today });
    groups.set(key, entries);
  }

  const filtered = hasCalendarFilters(filters);
  const months = window
    .filter((month) => filters.month === null || month.month === filters.month)
    .map((month): CalendarMonth => {
      const entries = (groups.get(month.key) ?? []).sort(
        (a, b) =>
          a.edition.start.localeCompare(b.edition.start) ||
          a.festival.name.localeCompare(b.festival.name),
      );
      const loaded = coverageEnd !== null && `${month.key}-01` <= coverageEnd;
      const status: MonthStatus = entries.length > 0 ? 'events' : loaded ? 'empty' : 'not-loaded';
      return { ...month, status, entries };
    })
    .filter((month) => !filtered || month.entries.length > 0);

  const all = months.flatMap((month) => month.entries);
  return { months, count: all.length, next: all[0] ?? null };
}
