'use client';

import { useLocale, useTranslations } from 'next-intl';
import {
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  Suspense,
  useLayoutEffect,
  useState,
} from 'react';
import { countdown } from '@viajacol/shell/features/countdown/model/countdown';
import { CountdownText } from '@viajacol/shell/features/countdown/view/CountdownText';
import { Link } from '@viajacol/shell/i18n/navigation';
import { formatEditionRange } from '@viajacol/shell/lib/dates';
import type { CalendarFestival } from '../model/calendar';
import { type CalendarFilters, NO_FILTERS, sameCalendarFilters } from '../model/filters';
import { useCalendarFiltersViewModel } from '../viewmodel/useCalendarFiltersViewModel';
import {
  type FestivalCalendarViewModel,
  useFestivalCalendarViewModel,
} from '../viewmodel/useFestivalCalendarViewModel';
import { CalendarFilterBar, type RegionOption } from './CalendarFilterBar';
import { CalendarMonths, CalendarSkeleton } from './CalendarMonths';

type Props = {
  festivals: readonly CalendarFestival[];
  regions: readonly RegionOption[];
  /** El día (`AAAA-MM-DD`, Colombia) con el que el servidor dibujó la página. */
  today: string;
};

type MonthOptions = FestivalCalendarViewModel['monthOptions'];

const ACTION =
  'inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90';

/** La próxima fiesta y su cuenta regresiva (US3). El espacio está reservado para no mover nada. */
function NextFestival({ vm }: { vm: FestivalCalendarViewModel }) {
  const t = useTranslations('calendar');
  const locale = useLocale();
  const next = vm.phase === 'ready' ? vm.calendar?.next : null;

  return (
    <div className="mt-4 min-h-28">
      {next ? (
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
          {/* La cuenta regresiva depende de «ahora»: se escribe al montar, en su línea reservada. */}
          <p className="mt-1 min-h-6 font-semibold">
            {vm.now !== null ? (
              <>
                <CountdownText value={countdown(vm.now, next.edition)} />{' '}
                <span className="text-sm font-normal text-muted">({t('timeZone')})</span>
              </>
            ) : null}
          </p>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Controles enlazados a la URL (US2). Al montar y en cada cambio avisan los filtros antes de pintar,
 * como en las listas: la URL es un sistema externo y el calendario se sincroniza con ella.
 */
function UrlControls({
  regions,
  monthOptions,
  onFiltersChange,
}: {
  regions: readonly RegionOption[];
  monthOptions: MonthOptions;
  onFiltersChange: Dispatch<SetStateAction<CalendarFilters>>;
}) {
  const vm = useCalendarFiltersViewModel();
  const { month, region, unesco } = vm.filters;

  useLayoutEffect(() => {
    const next = { month, region, unesco };
    onFiltersChange((previous) => (sameCalendarFilters(previous, next) ? previous : next));
  }, [month, region, unesco, onFiltersChange]);

  return (
    <CalendarFilterBar
      regions={regions}
      filters={vm.filters}
      monthOptions={monthOptions}
      onMonth={vm.setMonth}
      onRegion={vm.setRegion}
      onUnesco={vm.setUnesco}
    />
  );
}

/**
 * «Quitar filtros». Solo aparece cuando hay filtros, y eso solo pasa en el cliente: nunca se dibuja
 * en el servidor, así que puede leer la URL fuera del `<Suspense>` de los controles.
 */
function ClearFilters({ className, children }: { className: string; children: ReactNode }) {
  const { clear } = useCalendarFiltersViewModel();
  return (
    <button type="button" onClick={clear} className={className}>
      {children}
    </button>
  );
}

/**
 * Calendario de fiestas (spec 005, US1–US4). El servidor lo dibuja con las ediciones y se hidrata tal
 * cual (research D-11). Solo los controles leen la URL con nuqs, así que van en su propio
 * `<Suspense>`: el HTML trae su respaldo deshabilitado, del mismo alto.
 */
export function FestivalCalendar({ festivals, regions, today }: Props) {
  const t = useTranslations('calendar');
  const tFilters = useTranslations('catalog.filters');
  const [filters, setFilters] = useState<CalendarFilters>(NO_FILTERS);
  const vm = useFestivalCalendarViewModel(festivals, { filters, serverToday: today });

  return (
    <>
      <Suspense
        fallback={
          <CalendarFilterBar
            regions={regions}
            filters={NO_FILTERS}
            monthOptions={vm.monthOptions}
            disabled
          />
        }
      >
        <UrlControls
          regions={regions}
          monthOptions={vm.monthOptions}
          onFiltersChange={setFilters}
        />
      </Suspense>
      <div className="mt-6 flex min-h-11 items-center justify-between gap-4">
        <p role="status" className="text-sm text-muted">
          {vm.phase === 'ready' && vm.calendar ? t('results', { count: vm.calendar.count }) : null}
          {vm.phase === 'loading' ? t('loading') : null}
        </p>
        {vm.hasFilters ? (
          <ClearFilters className="min-h-11 rounded-md px-3 text-sm font-semibold text-link underline underline-offset-4">
            {tFilters('clear')}
          </ClearFilters>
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
            <ClearFilters className={`mt-4 ${ACTION}`}>{tFilters('clear')}</ClearFilters>
          </div>
        )
      ) : null}
    </>
  );
}
