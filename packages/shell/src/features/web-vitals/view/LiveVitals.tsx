'use client';

import { useLocale, useTranslations } from 'next-intl';
import { formatMetric, METRIC_NAMES, type Rating, THRESHOLDS } from '../../../domain/web-vitals';
import { useLiveVitalsViewModel } from '../viewmodel/useLiveVitalsViewModel';

/** El punto de color acompaña al texto de la calificación (no es la única señal). */
const DOT: Record<Rating, string> = {
  good: 'bg-emerald-600',
  'needs-improvement': 'bg-amber-500',
  poor: 'bg-red-600',
};

/** Panel de métricas de la visita (spec 011, US3): vista sin reglas; todo sale del ViewModel. */
export function LiveVitals() {
  const { current, metrics, previous } = useLiveVitalsViewModel();
  const t = useTranslations('howBuilt.vitals');
  const locale = useLocale();

  return (
    <div className="mt-6">
      <p aria-live="polite" className="text-sm text-muted">
        {current
          ? t('measuredOn', { path: current.path, type: t(`navTypes.${current.typeKey}`) })
          : t('waiting')}
      </p>
      <ul role="list" className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {metrics.map((metric) => (
          <li
            key={metric.name}
            className="flex flex-col rounded-xl border border-line bg-surface p-4"
          >
            <p className="font-display font-semibold">{metric.name}</p>
            <p className="min-h-10 text-xs text-muted">{t(`names.${metric.name}`)}</p>
            {metric.status === 'measured' ? (
              <>
                <p className="mt-2 font-display text-2xl font-bold">
                  {formatMetric(metric.name, metric.value, locale)}
                </p>
                <p className="mt-1 flex min-h-10 items-start gap-1.5 text-sm">
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 size-2.5 shrink-0 rounded-full ${DOT[metric.rating]}`}
                  />
                  {t(`ratings.${metric.rating}`)}
                </p>
              </>
            ) : (
              <>
                <p className="mt-2 font-display text-2xl font-bold text-muted">{t('pending')}</p>
                <p className="mt-1 min-h-10 text-sm text-muted">{t(`hints.${metric.name}`)}</p>
              </>
            )}
            <p className="mt-auto pt-2 text-xs text-muted">
              {t('threshold', {
                value: formatMetric(metric.name, THRESHOLDS[metric.name][0], locale),
              })}
            </p>
          </li>
        ))}
      </ul>
      {previous.length > 0 ? (
        <details className="mt-4 rounded-xl border border-line bg-surface">
          <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-semibold">
            {t('previous', { count: previous.length })}
          </summary>
          <ul role="list" className="space-y-1 px-4 pb-4 text-sm">
            {previous.map((nav) => (
              <li key={nav.key}>
                <code className="font-mono">{nav.path}</code>{' '}
                <span className="text-muted">
                  {METRIC_NAMES.flatMap((name) => {
                    const measured = nav.metrics[name];
                    return measured
                      ? [`${name} ${formatMetric(name, measured.value, locale)}`]
                      : [];
                  }).join(' · ')}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
