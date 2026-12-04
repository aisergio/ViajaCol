'use client';

import { useLocale, useTranslations } from 'next-intl';
// Precarga solo con intención, como las tarjetas del catálogo (spec 004, D-11).
import { IntentLink as Link } from '@viajacol/shell/components/IntentLink';
import { ITEM_KINDS, type ItemKind } from '@/domain/trip';
import { CountdownText } from '@viajacol/shell/features/countdown/view/CountdownText';
import { formatDateRange } from '@viajacol/shell/lib/dates';
import type { TripCardState } from '../viewmodel/usePersonalHomeViewModel';
import { PRIMARY_LINK, PersonalCard, SkeletonLines, TEXT_LINK, TRIP_CARD_ID } from './PersonalCard';
import { TripInvite } from './PersonalInvites';

function KindList({ kinds }: { kinds: Record<ItemKind, number> }) {
  const t = useTranslations('home.personal.kinds');
  return (
    <ul className="flex flex-wrap gap-2">
      {ITEM_KINDS.filter((kind) => kinds[kind] > 0).map((kind) => (
        <li key={kind} className="rounded-full border border-line px-3 py-1 text-sm">
          {t(kind, { count: kinds[kind] })}
        </li>
      ))}
    </ul>
  );
}

/** «Tu próximo viaje» (spec 010, US1 y US3). Solo presenta el estado que arma el ViewModel. */
export function TripCard({ state, signInHref }: { state: TripCardState; signInHref: string }) {
  const t = useTranslations('home.personal');
  const locale = useLocale();

  if (state.status === 'empty') return <TripInvite />;

  return (
    <PersonalCard id={TRIP_CARD_ID} title={t('trip.title')} busy={state.status === 'loading'}>
      {state.status === 'loading' ? <SkeletonLines label={t('loading')} /> : null}

      {state.status === 'error' ? (
        <>
          <p>{t('trip.error')}</p>
          <div className="mt-auto pt-2">
            <Link href="/mi-viaje" className={TEXT_LINK}>
              {t('trip.goToTrips')}
            </Link>
          </div>
        </>
      ) : null}

      {state.status === 'trip' ? (
        <>
          {state.greeting ? (
            <p className="text-muted">{t('trip.greeting', { name: state.greeting })}</p>
          ) : null}
          <p className="font-display text-xl font-bold">{state.trip.name}</p>
          <p>
            {formatDateRange(state.trip.startDate, state.trip.endDate, locale)}
            {state.countdown && state.countdown.kind !== 'past' ? (
              <>
                {' · '}
                <span className="font-semibold">
                  <CountdownText value={state.countdown} />
                </span>
              </>
            ) : null}
          </p>
          <p className="text-sm text-muted">
            {t('trip.summary', { days: state.days, travelers: state.trip.travelers })}
          </p>
          {state.trip.itemCount === 0 ? (
            <p className="text-sm">{t('trip.noItems')}</p>
          ) : (
            <KindList kinds={state.trip.kinds} />
          )}
          <div className="mt-auto flex flex-wrap items-center gap-4 pt-2">
            <Link href={`/mi-viaje/${state.trip.tripId}`} className={PRIMARY_LINK}>
              {t('trip.open')}
              <span className="sr-only">: {state.trip.name}</span>
            </Link>
            {state.more > 0 ? (
              <Link href="/mi-viaje" className={TEXT_LINK}>
                {t('trip.more', { count: state.more })}
              </Link>
            ) : null}
          </div>
        </>
      ) : null}

      {state.status === 'no-trips' ? (
        <>
          <p>{t('trip.none')}</p>
          <div className="mt-auto flex flex-wrap items-center gap-4 pt-2">
            <Link href="/mi-viaje" className={PRIMARY_LINK}>
              {t('trip.create')}
            </Link>
            <Link href="/recomendador" className={TEXT_LINK}>
              {t('trip.ideas')}
            </Link>
          </div>
        </>
      ) : null}

      {state.status === 'draft' ? (
        <>
          <p>{t('trip.draft', { count: state.count })}</p>
          <KindList kinds={state.kinds} />
          <div className="mt-auto flex flex-wrap items-center gap-4 pt-2">
            {/* «Entrar» es un Route Handler: enlace normal, no navegación del cliente. */}
            <a href={signInHref} className={PRIMARY_LINK}>
              {t('trip.signIn')}
            </a>
            <Link href="/mi-viaje" className={TEXT_LINK}>
              {t('trip.seeDraft')}
            </Link>
          </div>
        </>
      ) : null}
    </PersonalCard>
  );
}
