'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Suspense } from 'react';
import { countdown } from '@/features/festival-countdown/model/countdown';
import { CountdownText } from '@/features/festival-countdown/view/CountdownText';
import { Link } from '@/i18n/navigation';
import { formatEditionRange } from '@/lib/dates';
import type { CalendarFestival } from '../model/calendar';
import { NO_FILTERS } from '../model/filters';
import {
  type FestivalCalendarViewModel,
  useFestivalCalendarViewModel,
} from '../viewmodel/useFestivalCalendarViewModel';
import { CalendarFilterBar, type RegionOption } from './CalendarFilterBar';
import { CalendarMonths, CalendarSkeleton } from './CalendarMonths';

type Props = { festivals: readonly CalendarFestival[]; regions: readonly RegionOption[] };

const ACTION =
  'inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90';

/** La próxima fiesta y su cuenta regresiva (US3). El espacio está reservado para no mover nada. */
function NextFestival({ vm }: { vm: FestivalCalendarViewModel }) {
  const t = useTranslations('calendar');
  const locale = useLocale();
  const next = vm.phase === 'ready' ? vm.calendar?.next : null;

  return (
    <div className="mt-4 min-h-28">
      {next && vm.now !== null ? (
        <div className="rounded-xl border border-primary/40 bg-surface p-4">
          <p className="text-sm font-semibold tracking-wide text-link uppercase">{t('next')}</p>
          <p className="mt-1 font-display text-xl font-bold">
            <Link
              href={`/fiestas/${next.festival.slug}`}
              className="underline-offset-4 hover:underline"
            >
              {next.festival.name}
            </Link>{' '}
            · {formatEditionRange(next.edition.start, next.edition.end, locale)}
          </p>
          <p className="mt-1 font-semibold">
            <CountdownText value={countdown(vm.now, next.edition)} />{' '}
            <span className="text-sm font-normal text-muted">({t('timeZone')})</span>
          </p>
        </div>
      ) : null}
    </div>
  );
}

function Calendar({ festivals, regions }: Props) {
  const vm = useFestivalCalendarViewModel(festivals);
  const t = useTranslations('calendar');
  const tFilters = useTranslations('catalog.filters');

  return (
    <>
      <CalendarFilterBar
        regions={regions}
        filters={vm.filters}
        monthOptions={vm.monthOptions}
        disabled={vm.now === null}
        onMonth={vm.setMonth}
        onRegion={vm.setRegion}
        onUnesco={vm.setUnesco}
      />
      <div className="mt-6 flex min-h-11 items-center justify-between gap-4">
        <p role="status" className="text-sm text-muted">
          {vm.phase === 'ready' && vm.calendar ? t('results', { count: vm.calendar.count }) : null}
          {vm.phase === 'loading' ? t('loading') : null}
        </p>
        {vm.hasFilters ? (
          <button
            type="button"
            onClick={vm.clear}
            className="min-h-11 rounded-md px-3 text-sm font-semibold text-link underline underline-offset-4"
          >
            {tFilters('clear')}
          </button>
        ) : null}
      </div>
      <NextFestival vm={vm} />
      <p className="mt-2 text-sm text-muted">{t('estimatedHelp')}</p>
      {vm.phase === 'error' ? (
        <div role="alert" className="mt-6 rounded-xl border border-line bg-surface p-6 text-center">
          <p className="font-semibold">{t('error')}</p>
          <button type="button" onClick={vm.retry} className={`mt-4 ${ACTION}`}>
            {t('retry')}
          </button>
        </div>
      ) : null}
      {vm.phase === 'loading' ? <CalendarSkeleton /> : null}
      {vm.phase === 'ready' && vm.calendar ? (
        vm.calendar.months.length > 0 ? (
          <CalendarMonths months={vm.calendar.months} />
        ) : (
          <div className="mt-8 rounded-xl border border-dashed border-line p-10 text-center">
            <p className="text-lg font-semibold">{t('noResults')}</p>
            <button type="button" onClick={vm.clear} className={`mt-4 ${ACTION}`}>
              {tFilters('clear')}
            </button>
          </div>
        )
      ) : null}
    </>
  );
}

/** Lo que se ve antes de hidratar (la página es estática): filtros deshabilitados y espacio reservado. */
function StaticCalendar({ regions }: Pick<Props, 'regions'>) {
  return (
    <>
      <CalendarFilterBar
        regions={regions}
        filters={NO_FILTERS}
        monthOptions={Array.from({ length: 12 }, (_, index) => ({ month: index + 1, year: null }))}
        disabled
      />
      <div className="mt-6 min-h-11" />
      <div className="mt-4 min-h-28" />
      <CalendarSkeleton />
    </>
  );
}

/**
 * Calendario de fiestas (spec 005, US1–US4). nuqs lee la URL con `useSearchParams`, así que el
 * calendario va dentro de `<Suspense>`: el HTML estático trae el respaldo sin datos.
 */
export function FestivalCalendar(props: Props) {
  return (
    <Suspense fallback={<StaticCalendar regions={props.regions} />}>
      <Calendar {...props} />
    </Suspense>
  );
}
