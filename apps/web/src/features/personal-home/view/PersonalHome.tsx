'use client';

import { useTranslations } from 'next-intl';
import { type ReactNode, Suspense, lazy, useSyncExternalStore } from 'react';
import type { FestivalNames } from '../model/festivalsInDates';
import { type HomeMode, readHomeMode } from '../model/homeMode';
import { FESTIVALS_CARD_ID, PersonalCard, SkeletonLines, TRIP_CARD_ID } from './PersonalCard';

// El bloque personal (TanStack Query, store del borrador y vistas) solo se descarga con sesión o
// borrador: la mayoría de las visitas son anónimas y les basta el HTML (research D-02).
const PersonalSections = lazy(() => import('./PersonalSections'));

// La cookie indicadora y el borrador no avisan cuando cambian; basta leerlos al hidratar.
const subscribe = () => () => undefined;
const serverMode = (): HomeMode => 'none';
function browserMode(): HomeMode {
  let storage: Storage | null = null;
  try {
    storage = window.localStorage;
  } catch {
    // localStorage bloqueado: solo cuenta la cookie.
  }
  return readHomeMode(document.cookie, storage);
}

type Props = {
  /** Las invitaciones, dibujadas en el servidor: es lo que ve todo el que no tiene sesión ni borrador. */
  invites: ReactNode;
  festivalNames: FestivalNames;
  signInHref: string;
};

/**
 * Puerta de la franja «Para ti» (spec 010, research D-02). En el servidor y al hidratar el modo es
 * `none` y se ven las invitaciones del HTML; después, con sesión o borrador, se carga el bloque
 * personal dentro de `<Suspense>`, con un esqueleto del mismo alto mientras llega.
 */
export function PersonalHome({ invites, festivalNames, signInHref }: Props) {
  const mode = useSyncExternalStore(subscribe, browserMode, serverMode);
  if (mode === 'none') return invites;
  return (
    <Suspense fallback={<PersonalSkeleton />}>
      <PersonalSections mode={mode} festivalNames={festivalNames} signInHref={signInHref} />
    </Suspense>
  );
}

export function PersonalSkeleton() {
  const t = useTranslations('home.personal');
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <PersonalCard id={TRIP_CARD_ID} title={t('trip.title')} busy>
        <SkeletonLines label={t('loading')} />
      </PersonalCard>
      <PersonalCard id={FESTIVALS_CARD_ID} title={t('festivals.title')} busy>
        <SkeletonLines label={t('loading')} />
      </PersonalCard>
    </div>
  );
}
