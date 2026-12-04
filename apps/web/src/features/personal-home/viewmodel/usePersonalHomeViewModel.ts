'use client';

import { useQuery } from '@tanstack/react-query';
import { type ItemKind, type NextTripSummary, dayCount } from '@/domain/trip';
import { useAccountStore } from '@viajacol/shell/features/account/model/accountStore';
import { editionsQuery } from '@/features/festival-calendar/model/editionsQuery';
import { type Countdown, countdown } from '@/features/festival-countdown/model/countdown';
import { useNow } from '@/features/festival-countdown/viewmodel/useNow';
import { useDraftStore } from '@viajacol/catalog/features/trip-draft/model/draftStore';
import {
  type FestivalInDates,
  type FestivalNames,
  festivalsInDates,
} from '../model/festivalsInDates';
import { draftKinds } from '../model/homeMode';
import { nextTripQuery } from '../model/nextTripQuery';

type TripDates = { startDate: string; endDate: string };

export type TripCardState =
  | { status: 'loading' }
  | { status: 'error' }
  | {
      status: 'trip';
      trip: NextTripSummary;
      days: number;
      more: number;
      countdown: Countdown | null;
      greeting: string | null;
    }
  | { status: 'no-trips' }
  | { status: 'draft'; count: number; kinds: Record<ItemKind, number> }
  | { status: 'empty' };

export type FestivalWithCountdown = FestivalInDates & { countdown: Countdown | null };

export type FestivalsCardState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'no-dates' }
  | { status: 'none'; month: number }
  | { status: 'beyond'; month: number }
  | {
      status: 'list';
      festivals: FestivalWithCountdown[];
      total: number;
      month: number;
      dates: TripDates;
    };

type Params = {
  /** La puerta solo monta este bloque con sesión o con borrador (research D-02). */
  mode: 'session' | 'draft';
  festivalNames: FestivalNames;
};

/**
 * ViewModel de la franja «Para ti» (spec 010). Junta el estado de servidor (próximo viaje), el remoto
 * (ediciones, con la clave del calendario), los stores compartidos (borrador y cuenta) y el reloj, y
 * entrega a la vista el estado de cada tarjeta, ya derivado.
 */
export function usePersonalHomeViewModel({ mode, festivalNames }: Params) {
  const now = useNow();
  const name = useAccountStore((state) => (state.status === 'signed-in' ? state.name : ''));
  const draftItems = useDraftStore((state) => state.items);
  const session = mode === 'session';
  const tripQuery = useQuery({ ...nextTripQuery, enabled: session });
  const result = session ? tripQuery.data : undefined;
  const signedIn = result?.status === 'signed-in';
  const trip = result?.status === 'signed-in' ? result.trip : null;
  const editions = useQuery({ ...editionsQuery, enabled: trip !== null });
  const loadingTrip = session && tripQuery.isPending;

  let tripCard: TripCardState;
  if (loadingTrip) tripCard = { status: 'loading' };
  else if (session && tripQuery.isError) tripCard = { status: 'error' };
  else if (signedIn && trip)
    tripCard = {
      status: 'trip',
      trip,
      days: dayCount(trip.startDate, trip.endDate),
      more: result.more,
      countdown: now === null ? null : countdown(now, { start: trip.startDate, end: trip.endDate }),
      greeting: name || null,
    };
  else if (signedIn) tripCard = { status: 'no-trips' };
  else if (draftItems.length > 0)
    tripCard = { status: 'draft', count: draftItems.length, kinds: draftKinds(draftItems) };
  else tripCard = { status: 'empty' };

  let festivals: FestivalsCardState;
  if (loadingTrip) festivals = { status: 'loading' };
  else if (!trip) festivals = { status: 'no-dates' };
  else if (editions.isPending) festivals = { status: 'loading' };
  else if (editions.isError) festivals = { status: 'error' };
  else {
    const found = festivalsInDates(trip, editions.data, festivalNames);
    const month = Number(trip.startDate.slice(5, 7));
    festivals =
      found.status === 'list'
        ? {
            status: 'list',
            total: found.total,
            month,
            dates: { startDate: trip.startDate, endDate: trip.endDate },
            festivals: found.festivals.map((festival) => ({
              ...festival,
              countdown: now === null ? null : countdown(now, festival),
            })),
          }
        : { status: found.status, month };
  }

  return { tripCard, festivals };
}
