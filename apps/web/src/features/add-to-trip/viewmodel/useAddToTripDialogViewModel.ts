'use client';

import { useEffect, useState } from 'react';
import type { TripActionError, TripSummary } from '@/app/[locale]/mi-viaje/actions';
import { suggestedTripDay } from '@viajacol/contracts/fiestas';
import { dayDate } from '@/domain/trip';
import { clearSessionHint } from '@/features/account/model/session';
import {
  type DraftAddResult,
  type DraftKind,
  useDraftStore,
} from '@/features/trip-draft/model/draftStore';

export type DialogStatus =
  | { phase: 'loading' }
  | { phase: 'ready'; trips: TripSummary[] }
  | { phase: 'adding'; trips: TripSummary[]; tripId: string }
  | { phase: 'added'; trips: TripSummary[]; tripName: string }
  | { phase: 'error'; trips: TripSummary[]; error: TripActionError }
  /** La sesión venció: el elemento se guardó en el borrador local para no perderlo (US5). */
  | { phase: 'draft'; trips: TripSummary[]; result: DraftAddResult };

export interface AddToTripDialogActions {
  list: () => Promise<{ ok: true; trips: TripSummary[] } | { ok: false; error: TripActionError }>;
  add: (
    language: string,
    tripId: string,
    kind: DraftKind,
    slug: string,
    day?: number | null,
  ) => Promise<{ ok: true } | { ok: false; error: TripActionError }>;
}

/** Fechas de la edición de una fiesta, cuando se agrega desde el calendario (spec 005, US4). */
export type EditionWindow = { start: string; end: string };

type Entry = {
  locale: string;
  kind: DraftKind;
  slug: string;
  name: string;
  window?: EditionWindow | null;
};

/** Un viaje del diálogo y, si se cruza con la edición, el día sugerido (desde 0) y su fecha. */
export type TripOption = { trip: TripSummary; day: number | null; date: string | null };

/** Estado derivado: los viajes que se cruzan con la edición van primero (research D-08). */
function tripOptions(trips: readonly TripSummary[], window: EditionWindow | null): TripOption[] {
  const options = trips.map((trip) => {
    const day = window ? suggestedTripDay(window, trip) : null;
    return { trip, day, date: day === null ? null : dayDate(trip.startDate, day) };
  });
  return [
    ...options.filter((option) => option.day !== null),
    ...options.filter((option) => option.day === null),
  ];
}

/** Sin sesión válida, el indicador sobra: se borra y el elemento va al borrador. */
function saveToDraft({ kind, slug, name }: Entry, trips: TripSummary[]): DialogStatus {
  clearSessionHint();
  return {
    phase: 'draft',
    trips,
    result: useDraftStore.getState().add({ kind, slug, title: name }),
  };
}

/** ViewModel del diálogo: carga los viajes del usuario y agrega la ficha al elegido (US2). */
export function useAddToTripDialogViewModel(entry: Entry, actions: AddToTripDialogActions) {
  const { locale, kind, slug, name } = entry;
  const [status, setStatus] = useState<DialogStatus>({ phase: 'loading' });

  useEffect(() => {
    let cancelled = false;
    void actions.list().then((result) => {
      if (cancelled) return;
      if (result.ok) setStatus({ phase: 'ready', trips: result.trips });
      else if (result.error === 'sin-sesion')
        setStatus(saveToDraft({ locale, kind, slug, name }, []));
      else setStatus({ phase: 'error', trips: [], error: result.error });
    });
    return () => {
      cancelled = true;
    };
  }, [actions, locale, kind, slug, name]);

  const trips = 'trips' in status ? status.trips : [];
  const options = tripOptions(trips, entry.window ?? null);

  const add = async (trip: TripSummary) => {
    setStatus({ phase: 'adding', trips, tripId: trip.tripId });
    const day = options.find((option) => option.trip.tripId === trip.tripId)?.day ?? null;
    const result =
      day === null
        ? await actions.add(locale, trip.tripId, kind, slug)
        : await actions.add(locale, trip.tripId, kind, slug, day);
    if (result.ok) {
      const updated = trips.map((item) =>
        item.tripId === trip.tripId ? { ...item, count: item.count + 1 } : item,
      );
      setStatus({ phase: 'added', trips: updated, tripName: trip.name });
    } else if (result.error === 'sin-sesion') {
      setStatus(saveToDraft(entry, trips));
    } else {
      setStatus({ phase: 'error', trips, error: result.error });
    }
  };

  return { status, trips, options, add };
}
