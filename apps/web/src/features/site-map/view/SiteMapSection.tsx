'use client';

import { cn } from '@viajacol/ui';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { Suspense, type ReactNode } from 'react';
import { EMPTY_FILTERS } from '@viajacol/catalog/features/catalog-filters/model/filters';
import {
  FilterBar,
  type RegionOption,
} from '@viajacol/catalog/features/catalog-filters/view/FilterBar';
import { IntentLink } from '@viajacol/shell/components/IntentLink';
import { toPins, type MapSite } from '../model/siteMap';
import { useSiteMapViewModel, type MapView } from '../viewmodel/useSiteMapViewModel';
import { PinsLayer } from './PinsLayer';
import { SiteList } from './SiteList';
import { SiteMapLayout } from './SiteMapLayout';

/**
 * La escena 3D y three.js van en un fragmento aparte que se descarga la primera vez que se monta, es
 * decir, después de pulsar «Ver en 3D» (FR-006, research D-01). Nunca se dibuja en el servidor.
 */
const SiteMap3D = dynamic(() => import('./SiteMap3D'), { ssr: false });

type Props = {
  sites: MapSite[];
  regions: RegionOption[];
  /** Los departamentos en SVG, dibujados en el servidor (`MapPoster`). */
  basemap: ReactNode;
  width: number;
  height: number;
};

const button =
  'inline-flex min-h-11 items-center rounded-md px-4 text-sm font-semibold disabled:cursor-not-allowed';
const textLink =
  'inline-flex min-h-11 items-center px-2 text-sm font-semibold text-link underline underline-offset-4';

/**
 * Mapa y lista de sitios (View). Leer la URL con nuqs hace que, en una página estática, este subárbol
 * se dibuje en el cliente: el servidor manda un respaldo con la misma estructura (póster, marcadores y
 * lista completa con enlaces), que también sirve sin JavaScript.
 */
export function SiteMapSection(props: Props) {
  const t = useTranslations('siteMap');
  return (
    <section aria-label={t('label')} className="mx-auto max-w-6xl px-4">
      <Suspense fallback={<StaticSiteMap {...props} />}>
        <SiteMapExplorer {...props} />
      </Suspense>
    </section>
  );
}

function SiteMapExplorer({ sites, regions, basemap, width, height }: Props) {
  const vm = useSiteMapViewModel(sites);
  const t = useTranslations('siteMap');
  const tFilters = useTranslations('catalog.filters');
  const in3D = vm.view === 'loading' || vm.view === '3d';
  const messages: Record<MapView, string | null> = {
    '2d': null,
    loading: t('loading'),
    '3d': t('ready'),
    unsupported: t('unsupported'),
    error: t('error'),
  };

  return (
    <SiteMapLayout
      controls={
        <FilterBar
          regions={regions}
          withMonth={false}
          filters={vm.filters}
          onRegion={vm.setRegion}
          onQuery={vm.setQuery}
        />
      }
      status={t('results', { count: vm.results.length, total: vm.total })}
      actions={
        <>
          {vm.hasFilters ? (
            <button type="button" onClick={vm.clear} className={textLink}>
              {tFilters('clear')}
            </button>
          ) : null}
          <IntentLink href={vm.listHref} className={textLink}>
            {t('viewList')}
          </IntentLink>
        </>
      }
      regions={regions}
      activeRegion={vm.filters.region}
      width={width}
      height={height}
      mapLabel={vm.view === '3d' ? t('map3dLabel') : t('mapLabel', { count: vm.results.length })}
      basemap={basemap}
      pins={<PinsLayer pins={vm.pins} width={width} height={height} onSelect={vm.select} />}
      scene={
        in3D ? (
          <div
            data-testid="map-3d"
            className={cn(
              'absolute inset-0 bg-surface motion-safe:transition-opacity motion-safe:duration-300',
              vm.view === '3d' ? 'opacity-100' : 'opacity-0',
            )}
          >
            <SiteMap3D
              pins={vm.pins}
              activeRegion={vm.filters.region}
              onSelect={vm.select}
              onRegion={vm.toggleRegion}
              onReady={vm.on3DReady}
              onError={vm.on3DError}
            />
          </div>
        ) : null
      }
      toggle={
        <button
          type="button"
          // Mientras carga no se deshabilita: el foco se quedaría sin lugar (WCAG 2.4.3).
          aria-disabled={vm.view === 'loading' ? true : undefined}
          onClick={() => {
            if (vm.view === 'loading') return;
            if (in3D) vm.show2D();
            else vm.show3D();
          }}
          className={cn(button, 'bg-primary text-primary-foreground hover:opacity-90')}
        >
          {vm.view === 'loading' ? t('loading') : in3D ? t('show2d') : t('show3d')}
        </button>
      }
      message={messages[vm.view]}
      list={
        vm.results.length > 0 ? (
          <SiteList sites={vm.results} selected={vm.selected?.slug ?? null} onSelect={vm.select} />
        ) : (
          <div className="rounded-xl border border-dashed border-line p-10 text-center">
            <p className="text-lg font-semibold">{t('empty')}</p>
            <button
              type="button"
              onClick={vm.clear}
              className={cn(button, 'mt-4 bg-primary text-primary-foreground hover:opacity-90')}
            >
              {tFilters('clear')}
            </button>
          </div>
        )
      }
    />
  );
}

/** Respaldo del servidor mientras hidrata (y sin JavaScript): todo visible, controles quietos. */
function StaticSiteMap({ sites, regions, basemap, width, height }: Props) {
  const t = useTranslations('siteMap');
  return (
    <SiteMapLayout
      controls={<FilterBar regions={regions} withMonth={false} filters={EMPTY_FILTERS} disabled />}
      status={t('results', { count: sites.length, total: sites.length })}
      actions={
        <IntentLink href="/sitios" className={textLink}>
          {t('viewList')}
        </IntentLink>
      }
      regions={regions}
      activeRegion={null}
      width={width}
      height={height}
      mapLabel={t('mapLabel', { count: sites.length })}
      basemap={basemap}
      pins={<PinsLayer pins={toPins(sites, null, null)} width={width} height={height} />}
      scene={null}
      toggle={
        <button
          type="button"
          disabled
          className={cn(button, 'bg-primary text-primary-foreground opacity-60')}
        >
          {t('show3d')}
        </button>
      }
      message={null}
      list={<SiteList sites={sites} selected={null} />}
    />
  );
}
