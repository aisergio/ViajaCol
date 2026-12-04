'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useActionState, useSyncExternalStore } from 'react';
import { type TripFormState, crearViaje } from '@/app/[locale]/mi-viaje/actions';
import { hasSessionHint } from '@viajacol/shell/features/account/model/session';
import type { Recommendation } from '../model/recommend';

const subscribe = () => () => {};
const signedInSnapshot = () => hasSessionHint(document.cookie);
const serverSnapshot = () => false;

/**
 * «Crear viaje con estas fechas» (spec 009, FR-008; research D-08): con sesión, envía a la acción
 * `crearViaje` de la spec 007 el nombre con las regiones y las fechas; la acción valida, crea el
 * viaje y abre su página. Sin sesión no se muestra: cada sugerencia va al borrador.
 */
export function CreateTripFromRecommendation({
  recommendation,
}: {
  recommendation: Recommendation;
}) {
  const t = useTranslations('recommender.results');
  const tTrip = useTranslations('trip');
  const locale = useLocale();
  const signedIn = useSyncExternalStore(subscribe, signedInSnapshot, serverSnapshot);
  const [state, formAction, pending] = useActionState<TripFormState, FormData>(
    crearViaje.bind(null, locale),
    { status: 'idle' },
  );
  if (!signedIn) return null;

  const regions = recommendation.regions.map((region) => region.regionName);
  const name = t('tripName', {
    regions: new Intl.ListFormat(locale, { type: 'conjunction' }).format(regions),
  }).slice(0, 80);

  return (
    <form action={formAction} className="flex flex-wrap items-center gap-4">
      <input type="hidden" name="name" value={name} />
      <input type="hidden" name="startDate" value={recommendation.start} />
      <input type="hidden" name="endDate" value={recommendation.end} />
      <input type="hidden" name="travelers" value="1" />
      <input type="hidden" name="budget" value="0" />
      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 items-center rounded-md bg-primary px-5 font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
      >
        {pending ? t('creating') : t('createTrip')}
      </button>
      <p role="status" aria-live="polite" className="min-h-6 text-sm font-semibold">
        {state.status === 'error' ? tTrip(`errors.${state.error}`) : null}
      </p>
    </form>
  );
}
