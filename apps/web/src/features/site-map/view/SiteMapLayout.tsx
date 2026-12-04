'use client';

import type { RegionSlug } from '@viajacol/content/constants';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import type { RegionOption } from '@viajacol/catalog/features/catalog-filters/view/FilterBar';
import { REGION_COLORS, SITES_GEOJSON_URL } from '../model/siteMap';

type Props = {
  controls: ReactNode;
  status: string;
  actions: ReactNode;
  regions: readonly RegionOption[];
  activeRegion: RegionSlug | null;
  width: number;
  height: number;
  mapLabel: string;
  basemap: ReactNode;
  pins: ReactNode;
  scene: ReactNode;
  toggle: ReactNode;
  /** Aviso del 3D (cargando, listo, sin WebGL, error); va sobre el mapa para no mover la página. */
  message: string | null;
  list: ReactNode;
};

/**
 * Estructura del mapa (View), la misma para el respaldo del servidor y la versión interactiva: así,
 * al hidratar, nada cambia de tamaño (CLS).
 */
export function SiteMapLayout(props: Props) {
  const t = useTranslations('siteMap');
  return (
    <>
      {props.controls}
      <div className="mt-6 flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p role="status" className="text-sm text-muted">
          {props.status}
        </p>
        <div className="flex flex-wrap items-center gap-2">{props.actions}</div>
      </div>
      <div className="mt-2 grid gap-6 lg:grid-cols-2 lg:items-start">
        <figure>
          <div className="relative">
            <div
              role="img"
              aria-label={props.mapLabel}
              data-map-region={props.activeRegion ?? undefined}
              className="relative overflow-hidden rounded-xl border border-line bg-surface"
              style={{ aspectRatio: `${props.width} / ${props.height}` }}
            >
              {props.basemap}
              {props.pins}
              {props.scene}
            </div>
            {/* Fuera del `role="img"` (sus hijos no se leen) y encima del mapa (no mueve la página). */}
            <p
              role="status"
              data-testid="map-message"
              className="pointer-events-none absolute inset-x-2 bottom-2 rounded-md bg-background px-3 py-2 text-sm font-semibold shadow empty:bg-transparent empty:p-0 empty:shadow-none"
            >
              {props.message}
            </p>
          </div>
          <figcaption className="mt-3 space-y-3 text-sm text-muted">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {props.toggle}
              <ul aria-label={t('legend')} className="flex flex-wrap gap-x-3 gap-y-1">
                {props.regions.map((region) => (
                  <li key={region.slug} className="inline-flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="size-3 rounded-full"
                      style={{ backgroundColor: REGION_COLORS[region.slug] }}
                    />
                    {region.name}
                  </li>
                ))}
              </ul>
            </div>
            <p>
              {t.rich('attribution', {
                link: (chunks) => (
                  <a
                    href="https://www.naturalearthdata.com/"
                    className="underline underline-offset-2 hover:text-foreground"
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    {chunks}
                  </a>
                ),
              })}{' '}
              <a
                href={SITES_GEOJSON_URL}
                download
                className="inline-flex min-h-6 items-center underline underline-offset-2 hover:text-foreground"
              >
                {t('download')}
              </a>
            </p>
          </figcaption>
        </figure>
        {props.list}
      </div>
    </>
  );
}
