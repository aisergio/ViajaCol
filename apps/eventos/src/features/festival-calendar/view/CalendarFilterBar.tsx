'use client';

import type { RegionSlug } from '@viajacol/content/constants';
import { cn } from '@viajacol/ui';
import { useLocale, useTranslations } from 'next-intl';
import { monthName } from '@viajacol/shell/lib/dates';
import type { CalendarFilters } from '../model/filters';

export type RegionOption = { slug: RegionSlug; name: string };

type Props = {
  regions: readonly RegionOption[];
  filters: CalendarFilters;
  monthOptions: readonly { month: number; year: number | null }[];
  /** Mientras React no ha montado (o sin JavaScript), los controles se ven deshabilitados. */
  disabled?: boolean;
  onMonth?: (month: number | null) => void;
  onRegion?: (region: RegionSlug | null) => void;
  onUnesco?: (unesco: boolean) => void;
};

/** Filtros del calendario (View): muestran el estado de la URL y avisan los cambios al ViewModel. */
export function CalendarFilterBar({
  regions,
  filters,
  monthOptions,
  disabled = false,
  onMonth,
  onRegion,
  onUnesco,
}: Props) {
  const t = useTranslations('calendar');
  const tFilters = useTranslations('catalog.filters');
  const locale = useLocale();
  const chip = (pressed: boolean) =>
    cn(
      'inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed',
      pressed
        ? 'border-primary bg-primary text-primary-foreground'
        : 'border-line bg-background text-foreground hover:border-primary',
    );

  return (
    <div
      role="group"
      aria-label={t('filtersLabel')}
      className="space-y-4 rounded-xl border border-line bg-surface p-4"
    >
      <fieldset>
        <legend className="text-sm font-semibold">{tFilters('region')}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={filters.region === null}
            disabled={disabled}
            onClick={() => onRegion?.(null)}
            className={chip(filters.region === null)}
          >
            {tFilters('allRegions')}
          </button>
          {regions.map((region) => (
            <button
              key={region.slug}
              type="button"
              aria-pressed={filters.region === region.slug}
              disabled={disabled}
              onClick={() => onRegion?.(region.slug)}
              className={chip(filters.region === region.slug)}
            >
              {region.name}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,16rem)_1fr] sm:items-end">
        <label className="block text-sm font-semibold">
          {tFilters('month')}
          <select
            value={filters.month ?? ''}
            disabled={disabled}
            onChange={(event) => onMonth?.(event.target.value ? Number(event.target.value) : null)}
            className="mt-2 h-11 w-full rounded-md border border-line bg-background px-3 text-sm disabled:cursor-not-allowed"
          >
            <option value="">{tFilters('allMonths')}</option>
            {monthOptions.map(({ month, year }) => (
              <option key={month} value={month}>
                {monthName(month, locale)}
                {year ? ` ${year}` : ''}
              </option>
            ))}
          </select>
        </label>
        <label className="inline-flex min-h-11 items-center gap-3 text-sm font-semibold">
          <input
            type="checkbox"
            checked={filters.unesco}
            disabled={disabled}
            onChange={(event) => onUnesco?.(event.target.checked)}
            className="size-5 accent-primary disabled:cursor-not-allowed"
          />
          {t('unesco')}
        </label>
      </div>
    </div>
  );
}
