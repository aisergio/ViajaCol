'use client';

import { useQuery } from '@tanstack/react-query';
import { useNow } from '@viajacol/shell/features/countdown/viewmodel/useNow';
import { todayInColombia } from '@viajacol/shell/lib/dates';
import {
  type Calendar,
  type CalendarFestival,
  buildCalendar,
  monthWindow,
} from '../model/calendar';
import { editionsQuery } from '../model/editionsQuery';
import { type CalendarFilters, hasCalendarFilters } from '../model/filters';

export type CalendarPhase = 'loading' | 'error' | 'ready';

export type FestivalCalendarViewModel = {
  phase: CalendarPhase;
  calendar: Calendar | null;
  /** Milisegundos actuales; `null` en el servidor y al hidratar. */
  now: number | null;
  hasFilters: boolean;
  /** Los doce meses de la ventana, para el filtro de mes. */
  monthOptions: { key: string; year: number; month: number }[];
  retry: () => void;
};

/**
 * ViewModel del calendario (US1, US3). Une el estado remoto, los filtros que avisan los controles y
 * la fecha de Colombia. No lee la URL, así que el servidor lo puede dibujar (research D-11):
 * - Las ediciones llegan hidratadas desde el servidor; si no vinieron, se piden a `/api/fiestas`.
 * - Hasta montar se usa el día con el que el servidor dibujó la página, y así la hidratación coincide.
 * - Si falla un refresco, se siguen mostrando las ediciones que ya había.
 */
export function useFestivalCalendarViewModel(
  festivals: readonly CalendarFestival[],
  { filters, serverToday }: { filters: CalendarFilters; serverToday: string },
): FestivalCalendarViewModel {
  const query = useQuery(editionsQuery);
  const now = useNow();
  const today = now === null ? serverToday : todayInColombia(new Date(now));

  // Estado derivado: el React Compiler lo memoriza; no hace falta useMemo.
  const calendar = query.data
    ? buildCalendar({
        editions: query.data.editions,
        coverageEnd: query.data.coverageEnd,
        festivals,
        today,
        filters,
      })
    : null;

  const phase: CalendarPhase = calendar ? 'ready' : query.isError ? 'error' : 'loading';

  return {
    phase,
    calendar,
    now,
    hasFilters: hasCalendarFilters(filters),
    monthOptions: monthWindow(today),
    retry: () => void query.refetch(),
  };
}
