'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { withCode } from '@/components/how-built/withCode';
import type { RouteModeRow } from '../model/routeModesQuery';
import { useRouteModesViewModel } from '../viewmodel/useRouteModesViewModel';

const MODE_STYLE: Record<RouteModeRow['mode'], string> = {
  static: 'border-emerald-700/40',
  isr: 'border-amber-600/50',
  dynamic: 'border-sky-700/40',
};

/** Distancia a la pantalla desde la que se pide y se dibuja la tabla. */
const ROOT_MARGIN = '600px 0px';

/** Tabla de modos de renderizado (spec 011, US2): vista sin reglas; los datos llegan del ViewModel. */
export function RouteModesTable() {
  const anchor = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const element = anchor.current;
    if (near || !element || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: ROOT_MARGIN },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [near]);

  return (
    <div ref={anchor}>
      <RouteModesContent enabled={near} />
    </div>
  );
}

function RouteModesContent({ enabled }: { enabled: boolean }) {
  const { status, version, groups, counts } = useRouteModesViewModel({ enabled });
  const t = useTranslations('howBuilt.routes');
  const locale = useLocale();
  const kb = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });

  if (status === 'idle' || status === 'loading')
    return (
      <p role="status" className="mt-6 min-h-80 text-muted">
        {t(status === 'idle' ? 'deferred' : 'loading')}
      </p>
    );
  if (status === 'error')
    return (
      <p role="alert" className="mt-6 rounded-xl border border-line bg-surface p-4">
        {t('error')}
      </p>
    );

  return (
    <div className="mt-6">
      <p className="text-sm text-muted">
        {t('version', { version: (version ?? '').slice(0, 7) })} ·{' '}
        {t('summary', { static: counts.static, isr: counts.isr, dynamic: counts.dynamic })}
      </p>
      <dl className="mt-3 grid gap-2 text-sm md:grid-cols-3">
        {(['static', 'isr', 'dynamic'] as const).map((mode) => (
          <div
            key={mode}
            className={`rounded-lg border-l-4 bg-surface px-3 py-2 ${MODE_STYLE[mode]}`}
          >
            <dt className="font-semibold">{t(`modeNames.${mode}`)}</dt>
            <dd className="text-muted">{withCode(t(`legend.${mode}`))}</dd>
          </div>
        ))}
      </dl>
      {groups.map((group) => (
        <div
          key={group.kind}
          role="region"
          aria-label={t(`kinds.${group.kind}`)}
          tabIndex={0}
          className="mt-6 overflow-x-auto rounded-xl border border-line"
        >
          <table className="w-full min-w-[36rem] text-left text-sm">
            <caption className="bg-surface px-4 py-2 text-left font-display font-semibold">
              {t(`kinds.${group.kind}`)} ({group.routes.length})
            </caption>
            <thead className="border-b border-line text-muted">
              <tr>
                <th scope="col" className="px-4 py-2 font-medium">
                  {t('columns.route')}
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  {t('columns.mode')}
                </th>
                <th scope="col" className="px-4 py-2 text-right font-medium">
                  {t('columns.prerendered')}
                </th>
                <th scope="col" className="px-4 py-2 text-right font-medium">
                  {t('columns.js')}
                </th>
              </tr>
            </thead>
            <tbody>
              {group.routes.map((row) => (
                <tr key={row.route} className="border-b border-line last:border-b-0">
                  <td className="px-4 py-2">
                    <code className="font-mono text-xs break-all">{row.route}</code>
                  </td>
                  <td className="px-4 py-2">
                    <span
                      className={`inline-block rounded-md border-l-4 bg-surface px-2 ${MODE_STYLE[row.mode]}`}
                    >
                      {t(`modes.${row.mode}`, { seconds: row.revalidate ?? 0 })}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">{row.prerendered || '—'}</td>
                  <td className="px-4 py-2 text-right tabular-nums">
                    {row.firstLoadJs === null ? '—' : `${kb.format(row.firstLoadJs / 1024)} KB`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}
