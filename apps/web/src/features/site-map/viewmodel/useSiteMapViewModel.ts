'use client';

import type { RegionSlug } from '@viajacol/content/constants';
import { parseAsString, useQueryStates } from 'nuqs';
import { useState } from 'react';
import {
  filterCards,
  hasActiveFilters,
  MAX_QUERY_LENGTH,
  sanitizeFilters,
  type CatalogFilters,
} from '@viajacol/catalog/features/catalog-filters/model/filters';
import { CATALOG_FILTER_PARSERS } from '@viajacol/catalog/features/catalog-filters/viewmodel/useCatalogFiltersViewModel';
import { filtersHref, toPins, type MapPin, type MapSite } from '../model/siteMap';

/** 2D (póster) → cargando → 3D; sin WebGL o con una falla se queda en 2D con su aviso. */
export type MapView = '2d' | 'loading' | '3d' | 'unsupported' | 'error';

/**
 * Los filtros son los de Sitios (`?region=&q=`, mismos parsers) y la selección va en `?sitio=`, que
 * reemplaza la entrada del historial (research D-07). La vista no va a la URL: un enlace con «3D»
 * descargaría la librería sin que nadie la pidiera (FR-006).
 */
const parsers = {
  region: CATALOG_FILTER_PARSERS.region,
  q: CATALOG_FILTER_PARSERS.q,
  sitio: parseAsString.withOptions({ history: 'replace' }),
};

export type SiteMapViewModel = {
  filters: CatalogFilters;
  results: MapSite[];
  total: number;
  hasFilters: boolean;
  pins: MapPin[];
  selected: MapSite | null;
  listHref: string;
  view: MapView;
  setRegion: (region: RegionSlug | null) => void;
  toggleRegion: (region: RegionSlug) => void;
  setQuery: (query: string) => void;
  clear: () => void;
  /** Elige un sitio; elegir el mismo lo suelta. */
  select: (slug: string) => void;
  show3D: () => void;
  show2D: () => void;
  on3DReady: () => void;
  on3DError: () => void;
};

/** ¿El navegador puede crear un contexto WebGL? Se pregunta solo al pulsar «Ver en 3D». */
export function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

export function useSiteMapViewModel(
  sites: readonly MapSite[],
  { detectWebGL = hasWebGL }: { detectWebGL?: () => boolean } = {},
): SiteMapViewModel {
  const [params, setParams] = useQueryStates(parsers, { history: 'push' });
  const [view, setView] = useState<MapView>('2d');

  // Estado derivado: el React Compiler lo memoriza.
  const filters = sanitizeFilters({ region: params.region, query: params.q });
  const results = filterCards(sites, filters);
  const hasFilters = hasActiveFilters(filters);
  const visible = new Set(results.map((site) => site.slug));
  const selected = results.find((site) => site.slug === params.sitio) ?? null;

  /** Aplica filtros nuevos y suelta la selección si el sitio queda por fuera (US2, escenario 3). */
  const applyFilters = (next: Pick<CatalogFilters, 'region' | 'query'>) => {
    const keep =
      selected !== null &&
      filterCards([selected], { ...filters, ...next, month: null }).length === 1;
    void setParams({
      region: next.region,
      q: next.query || null,
      sitio: keep ? selected.slug : null,
    });
  };

  return {
    filters,
    results,
    total: sites.length,
    hasFilters,
    pins: toPins(sites, hasFilters ? visible : null, selected?.slug ?? null),
    selected,
    listHref: filtersHref('/sitios', filters),
    view,
    setRegion: (region) => applyFilters({ region, query: filters.query }),
    toggleRegion: (region) =>
      applyFilters({ region: filters.region === region ? null : region, query: filters.query }),
    setQuery: (query) =>
      applyFilters({ region: filters.region, query: query.slice(0, MAX_QUERY_LENGTH) }),
    clear: () => void setParams({ region: null, q: null, sitio: null }),
    select: (slug) => void setParams({ sitio: selected?.slug === slug ? null : slug }),
    show3D: () => setView(detectWebGL() ? 'loading' : 'unsupported'),
    show2D: () => setView('2d'),
    on3DReady: () => setView((current) => (current === 'loading' ? '3d' : current)),
    on3DError: () => setView('error'),
  };
}
