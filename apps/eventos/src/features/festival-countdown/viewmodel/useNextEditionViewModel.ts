'use client';

import { useQuery } from '@tanstack/react-query';
import { type PublicEdition, nextEdition } from '@viajacol/contracts/fiestas';
import { editionsQuery } from '@/features/festival-calendar/model/editionsQuery';
import { todayInColombia } from '@viajacol/shell/lib/dates';
import { type Countdown, countdown } from '@viajacol/shell/features/countdown/model/countdown';
import { useNow } from '@viajacol/shell/features/countdown/viewmodel/useNow';

export type NextEditionViewModel =
  | { status: 'pending' }
  | { status: 'none' }
  | { status: 'ready'; edition: PublicEdition; countdown: Countdown };

/**
 * Próxima edición de una fiesta y su cuenta regresiva, para la ficha (spec 005, US3). Comparte la
 * consulta del calendario. Si la API falla o la fiesta no tiene próxima edición, no hay nada que
 * mostrar: la ficha conserva la época del año del catálogo.
 */
export function useNextEditionViewModel(festival: string): NextEditionViewModel {
  const query = useQuery(editionsQuery);
  const now = useNow();
  if (query.isError) return { status: 'none' };
  if (now === null || !query.data) return { status: 'pending' };
  const edition = nextEdition(query.data.editions, festival, todayInColombia(new Date(now)));
  if (!edition) return { status: 'none' };
  return { status: 'ready', edition, countdown: countdown(now, edition) };
}
