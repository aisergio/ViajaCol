'use client';

import { cn } from '@viajacol/ui';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import { IntentLink } from '@viajacol/shell/components/IntentLink';
import { Link } from '@viajacol/shell/i18n/navigation';
import { REGION_COLORS, type MapSite } from '../model/siteMap';

type Props = {
  sites: readonly MapSite[];
  selected: string | null;
  /** Sin él (respaldo del servidor y sin JavaScript) cada sitio es un enlace a su ficha. */
  onSelect?: (slug: string) => void;
};

const row =
  'flex min-h-14 w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-background';

/** Lista de sitios (View): elegir uno lo resalta en el mapa y muestra «Ver ficha». */
export function SiteList({ sites, selected, onSelect }: Props) {
  const t = useTranslations('siteMap');
  const listRef = useRef<HTMLUListElement>(null);

  // Si la lista tiene su propio scroll (escritorio), el sitio elegido desde el mapa queda a la vista sin
  // mover la página.
  useEffect(() => {
    const list = listRef.current;
    const item = selected ? list?.querySelector<HTMLElement>(`[data-slug="${selected}"]`) : null;
    if (!list || !item || list.scrollHeight <= list.clientHeight) return;
    const top = item.offsetTop - list.offsetTop;
    if (top < list.scrollTop || top + item.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = Math.max(0, top - 8);
    }
  }, [selected]);

  return (
    <ul
      ref={listRef}
      role="list"
      aria-label={t('list')}
      className="space-y-1 rounded-xl border border-line bg-surface p-2 lg:max-h-[38rem] lg:overflow-y-auto"
    >
      {sites.map((site) => {
        const isSelected = site.slug === selected;
        const label = (
          <>
            <span
              aria-hidden="true"
              className="size-3 shrink-0 rounded-full ring-2 ring-background"
              style={{ backgroundColor: REGION_COLORS[site.region] }}
            />
            <span className="min-w-0">
              <span className="block font-semibold">{site.name}</span>
              <span className="block text-sm text-muted">
                {site.place} · {site.regionName}
              </span>
            </span>
          </>
        );
        return (
          <li
            key={site.slug}
            data-slug={site.slug}
            data-selected={isSelected ? 'true' : undefined}
            className={cn('rounded-lg', isSelected && 'bg-background ring-2 ring-primary')}
          >
            {onSelect ? (
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelect(site.slug)}
                className={row}
              >
                {label}
              </button>
            ) : (
              <Link href={`/sitios/${site.slug}`} prefetch={false} className={row}>
                {label}
              </Link>
            )}
            {isSelected ? (
              <p className="px-3 pb-3">
                <IntentLink
                  href={`/sitios/${site.slug}`}
                  aria-label={t('viewDetailOf', { name: site.name })}
                  className="inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
                >
                  {t('viewDetail')}
                </IntentLink>
              </p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
