'use client';

import { useQuery } from '@tanstack/react-query';
import { REGION_SLUGS, type RegionSlug } from '@viajacol/content/constants';
import { parseAsBoolean, parseAsInteger, parseAsStringLiteral, useQueryStates } from 'nuqs';
import { useNow } from '@/features/festival-countdown/viewmodel/useNow';
import { todayInColombia } from '@/lib/dates';
import {
  type Calendar,
  type CalendarFestival,
  buildCalendar,
  monthWindow,
} from '../model/calendar';
import { editionsQuery } from '../model/editionsQuery';
import {
  type CalendarFilters,
  hasCalendarFilters,
  sanitizeCalendarFilters,
} from '../model/filters';

/**
 * Filtros en la URL (estado global por URL; research D-05). Cada cambio agrega una entrada al
 * historial, así que «atrás» vuelve al filtro anterior. La navegación es superficial.
 */
const parsers = {
  mes: parseAsInteger,
  region: parseAsStringLiteral(REGION_SLUGS),
  unesco: parseAsBoolean,
};

export type CalendarPhase = 'loading' | 'error' | 'ready';

export type FestivalCalendarViewModel = {
  phase: CalendarPhase;
  calendar: Calendar | null;
  /** Milisegundos actuales; `null` hasta montar (la página es estática). */
  now: number | null;
  filters: CalendarFilters;
  hasFilters: boolean;
  /** Los meses del filtro, en el orden de la ventana cuando ya se conoce la fecha. */
  monthOptions: { month: number; year: number | null }[];
  setMonth: (month: number | null) => void;
  setRegion: (region: RegionSlug | null) => void;
  setUnesco: (unesco: boolean) => void;
  clear: () => void;
  retry: () => void;
};

const CALENDAR_MONTHS = Array.from({ length: 12 }, (_, index) => ({
  month: index + 1,
  year: null,
}));

/** ViewModel del calendario (US1, US2): une el estado remoto, la URL y la fecha de Colombia. */
export function useFestivalCalendarViewModel(
  festivals: readonly CalendarFestival[],
): FestivalCalendarViewModel {
  const [params, setParams] = useQueryStates(parsers, { history: 'push' });
  const filters = sanitizeCalendarFilters(params);
  const query = useQuery(editionsQuery);
  const now = useNow();
  const today = now === null ? null : todayInColombia(new Date(now));

  // Estado derivado: el React Compiler lo memoriza; no hace falta useMemo.
  const calendar =
    today !== null && query.data
      ? buildCalendar({
          editions: query.data.editions,
          coverageEnd: query.data.coverageEnd,
          festivals,
          today,
          filters,
        })
      : null;

  const phase: CalendarPhase = query.isError ? 'error' : calendar ? 'ready' : 'loading';

  return {
    phase,
    calendar,
    now,
    filters,
    hasFilters: hasCalendarFilters(filters),
    monthOptions: today === null ? CALENDAR_MONTHS : monthWindow(today),
    setMonth: (month) => void setParams({ mes: month }),
    setRegion: (region) => void setParams({ region }),
    setUnesco: (unesco) => void setParams({ unesco: unesco || null }),
    clear: () => void setParams({ mes: null, region: null, unesco: null }),
    retry: () => void query.refetch(),
  };
}
