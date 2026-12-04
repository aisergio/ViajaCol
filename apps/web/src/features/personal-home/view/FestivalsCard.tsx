'use client';

import { useLocale, useTranslations } from 'next-intl';
// Precarga solo con intención, como las tarjetas del catálogo (spec 004, D-11).
import { IntentLink as Link } from '@viajacol/shell/components/IntentLink';
import { AddToTripButton } from '@viajacol/catalog/features/add-to-trip/view/AddToTripButton';
import { CountdownText } from '@viajacol/shell/features/countdown/view/CountdownText';
import { formatDateRange } from '@viajacol/shell/lib/dates';
import type { FestivalsCardState } from '../viewmodel/usePersonalHomeViewModel';
import { FESTIVALS_CARD_ID, PersonalCard, SkeletonLines, TEXT_LINK } from './PersonalCard';
import { FestivalsInvite } from './PersonalInvites';

/** «Fiestas en tus fechas» (spec 010, US2). Solo presenta el estado que arma el ViewModel. */
export function FestivalsCard({ state }: { state: FestivalsCardState }) {
  const t = useTranslations('home.personal');
  const locale = useLocale();

  if (state.status === 'no-dates') return <FestivalsInvite />;

  return (
    <PersonalCard
      id={FESTIVALS_CARD_ID}
      title={t('festivals.title')}
      busy={state.status === 'loading'}
    >
      {state.status === 'loading' ? <SkeletonLines label={t('loading')} /> : null}

      {state.status === 'error' || state.status === 'beyond' ? (
        <>
          <p>{t(state.status === 'error' ? 'festivals.error' : 'festivals.beyond')}</p>
          <div className="mt-auto pt-2">
            <Link href="/calendario" className={TEXT_LINK}>
              {t('festivals.inviteCalendar')}
            </Link>
          </div>
        </>
      ) : null}

      {state.status === 'none' ? (
        <>
          <p>{t('festivals.none')}</p>
          <div className="mt-auto pt-2">
            <Link href={`/calendario?mes=${state.month}`} className={TEXT_LINK}>
              {t('festivals.calendar')}
            </Link>
          </div>
        </>
      ) : null}

      {state.status === 'list' ? (
        <>
          <p className="text-sm text-muted">
            {t('festivals.during', {
              dates: formatDateRange(state.dates.startDate, state.dates.endDate, locale),
            })}
          </p>
          <ul className="space-y-4">
            {state.festivals.map((festival) => (
              <li
                key={festival.slug}
                className="border-t border-line pt-3 first:border-t-0 first:pt-0"
              >
                <p className="font-semibold">
                  <Link
                    href={`/fiestas/${festival.slug}`}
                    className="underline underline-offset-4 hover:text-link"
                  >
                    {festival.name}
                  </Link>
                  {festival.place ? (
                    <span className="font-normal text-muted"> · {festival.place}</span>
                  ) : null}
                </p>
                <p className="text-sm">
                  {formatDateRange(festival.start, festival.end, locale)}
                  {festival.estimated ? ` (${t('festivals.estimated')})` : null}
                  {festival.countdown && festival.countdown.kind !== 'past' ? (
                    <>
                      {' · '}
                      <CountdownText value={festival.countdown} />
                    </>
                  ) : null}
                </p>
                <AddToTripButton
                  kind="fiesta"
                  slug={festival.slug}
                  name={festival.name}
                  window={{ start: festival.start, end: festival.end }}
                  compact
                />
              </li>
            ))}
          </ul>
          {state.total > state.festivals.length ? (
            <div className="mt-auto pt-2">
              <Link href={`/calendario?mes=${state.month}`} className={TEXT_LINK}>
                {t('festivals.moreInCalendar', { count: state.total - state.festivals.length })}
              </Link>
            </div>
          ) : null}
        </>
      ) : null}
    </PersonalCard>
  );
}
