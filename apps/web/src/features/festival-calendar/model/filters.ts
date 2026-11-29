import { REGION_SLUGS, type RegionSlug } from '@viajacol/content/constants';

/** Filtros del calendario (spec 005, US2). Viven en la URL: `?mes=&region=&unesco=` (research D-05). */
export type CalendarFilters = {
  /** 1 a 12: en la ventana de doce meses cada número aparece una sola vez. */
  month: number | null;
  region: RegionSlug | null;
  unesco: boolean;
};

export const NO_FILTERS: CalendarFilters = { month: null, region: null, unesco: false };

/** Lo inválido se ignora sin error, como en la lista del catálogo. */
export function sanitizeCalendarFilters(raw: {
  mes?: number | null;
  region?: string | null;
  unesco?: boolean | null;
}): CalendarFilters {
  const month =
    typeof raw.mes === 'number' && Number.isInteger(raw.mes) && raw.mes >= 1 && raw.mes <= 12
      ? raw.mes
      : null;
  const region = REGION_SLUGS.find((slug) => slug === raw.region) ?? null;
  return { month, region, unesco: raw.unesco === true };
}

export function hasCalendarFilters(filters: CalendarFilters): boolean {
  return filters.month !== null || filters.region !== null || filters.unesco;
}

/** Igualdad por valor: los controles avisan los filtros, y si no cambiaron no se vuelve a dibujar. */
export function sameCalendarFilters(a: CalendarFilters, b: CalendarFilters): boolean {
  return a.month === b.month && a.region === b.region && a.unesco === b.unesco;
}
