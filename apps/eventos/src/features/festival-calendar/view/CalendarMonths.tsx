'use client';

import { useLocale, useTranslations } from 'next-intl';
import { AddToTripButton } from '@viajacol/catalog/features/add-to-trip/view/AddToTripButton';
import { Link } from '@viajacol/shell/i18n/navigation';
import { formatEditionRange, formatMonthYear } from '@viajacol/shell/lib/dates';
import type { CalendarEntry, CalendarMonth } from '../model/calendar';

const badge = 'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold';

/** Una tarjeta por edición (FR-005): fechas, nombre, lugar, marcas, nota, fuente y el botón (US4). */
function EditionCard({ entry }: { entry: CalendarEntry }) {
  const t = useTranslations('calendar');
  const locale = useLocale();
  const { edition, festival, ongoing } = entry;

  return (
    <li className="flex">
      <article className="flex w-full flex-col rounded-xl border border-line bg-surface p-4">
        <p className="text-sm font-bold text-link">
          {formatEditionRange(edition.start, edition.end, locale)}
        </p>
        <h3 className="mt-1 font-display text-lg leading-snug font-bold">
          <Link href={`/fiestas/${festival.slug}`} className="underline-offset-4 hover:underline">
            {festival.name}
          </Link>
        </h3>
        <p className="text-sm text-muted">
          {[festival.place, festival.regionName].filter(Boolean).join(' · ')}
        </p>
        <p className="mt-2 flex flex-wrap gap-2">
          {ongoing ? (
            <span className={`${badge} border-primary bg-primary text-primary-foreground`}>
              {t('ongoing')}
            </span>
          ) : null}
          {festival.unesco ? (
            <span className={`${badge} border-line`}>{t('unescoBadge')}</span>
          ) : null}
          {edition.status === 'estimated' ? (
            <span className={`${badge} border-dashed border-line text-muted`}>
              {t('estimated')}
            </span>
          ) : null}
        </p>
        {edition.note ? (
          <p className="mt-2 text-sm">{locale === 'en' ? edition.note.en : edition.note.es}</p>
        ) : null}
        <div className="mt-auto">
          <AddToTripButton
            kind="fiesta"
            slug={festival.slug}
            name={festival.name}
            window={{ start: edition.start, end: edition.end }}
            compact
          />
          <a
            href={edition.source}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-flex min-h-6 items-center text-sm text-link underline underline-offset-4"
          >
            {t('source')}
          </a>
        </div>
      </article>
    </li>
  );
}

/** Un encabezado por mes y la lista de sus tarjetas (FR-009). */
export function CalendarMonths({ months }: { months: readonly CalendarMonth[] }) {
  const t = useTranslations('calendar');
  const locale = useLocale();

  return (
    <div className="mt-8 space-y-10">
      {months.map((month) => (
        <section key={month.key} aria-labelledby={`mes-${month.key}`}>
          <h2 id={`mes-${month.key}`} className="font-display text-2xl font-bold">
            {formatMonthYear(month.year, month.month, locale)}
          </h2>
          {month.entries.length > 0 ? (
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {month.entries.map((entry) => (
                <EditionCard
                  key={`${entry.edition.festival}-${entry.edition.start}`}
                  entry={entry}
                />
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-muted">
              {month.status === 'not-loaded' ? t('notLoaded') : t('emptyMonth')}
            </p>
          )}
        </section>
      ))}
    </div>
  );
}

/** Mientras llegan los datos: dos meses de tarjetas vacías del mismo alto que las reales. */
export function CalendarSkeleton() {
  return (
    <div aria-hidden="true" className="mt-8 space-y-10">
      {[0, 1].map((month) => (
        <div key={month}>
          <div className="h-8 w-56 animate-pulse rounded-md bg-line motion-reduce:animate-none" />
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((card) => (
              <div
                key={card}
                className="h-60 animate-pulse rounded-xl border border-line bg-surface motion-reduce:animate-none"
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
