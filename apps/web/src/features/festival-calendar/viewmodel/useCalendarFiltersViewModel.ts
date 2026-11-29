'use client';

import { REGION_SLUGS, type RegionSlug } from '@viajacol/content/constants';
import { parseAsBoolean, parseAsInteger, parseAsStringLiteral, useQueryStates } from 'nuqs';
import { type CalendarFilters, sanitizeCalendarFilters } from '../model/filters';

/**
 * Filtros en la URL (estado global por URL; research D-05). Cada cambio agrega una entrada al
 * historial, así que «atrás» vuelve al filtro anterior. La navegación es superficial.
 */
const parsers = {
  mes: parseAsInteger,
  region: parseAsStringLiteral(REGION_SLUGS),
  unesco: parseAsBoolean,
};

export type CalendarFiltersViewModel = {
  filters: CalendarFilters;
  setMonth: (month: number | null) => void;
  setRegion: (region: RegionSlug | null) => void;
  setUnesco: (unesco: boolean) => void;
  clear: () => void;
};

/**
 * ViewModel de los filtros (US2). Es lo único del calendario que lee la URL: nuqs usa
 * `useSearchParams`, y en una página que se genera sin petición eso obliga a dibujar en el cliente.
 * Por eso solo lo usan los controles, dentro de su propio `<Suspense>`, y el resto del calendario se
 * dibuja en el servidor (research D-11).
 */
export function useCalendarFiltersViewModel(): CalendarFiltersViewModel {
  const [params, setParams] = useQueryStates(parsers, { history: 'push' });
  return {
    filters: sanitizeCalendarFilters(params),
    setMonth: (month) => void setParams({ mes: month }),
    setRegion: (region) => void setParams({ region }),
    setUnesco: (unesco) => void setParams({ unesco: unesco || null }),
    clear: () => void setParams({ mes: null, region: null, unesco: null }),
  };
}
