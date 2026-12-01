import type { RegionSlug } from '@viajacol/content/constants';
import type { CatalogFilters } from '@/features/catalog-filters/model/filters';

/**
 * Modelo del mapa de sitios (spec 008): funciones puras que usan el ViewModel, el póster y la escena 3D.
 */

/** Lo que el mapa necesita de un sitio. Es serializable: viaja como prop desde la página. */
export type MapSite = {
  slug: string;
  name: string;
  /** «Salento, Quindío». */
  place: string;
  /** Para el filtro de texto, que busca igual que en Sitios. */
  summary: string;
  region: RegionSlug;
  regionName: string;
  /** Posición en las unidades del mapa (`departamentos.json`). */
  x: number;
  y: number;
};

export type MapPin = Pick<MapSite, 'slug' | 'name' | 'region' | 'x' | 'y'> & {
  dimmed: boolean;
  selected: boolean;
};

/**
 * Un color por región, el mismo en el póster y en el 3D. Tonos medios que se leen sobre el fondo claro
 * y el oscuro; los marcadores llevan borde para separarse del departamento.
 */
export const REGION_COLORS: Readonly<Record<RegionSlug, string>> = {
  caribe: '#e3a81c',
  andina: '#9a7448',
  pacifica: '#13897f',
  orinoquia: '#d0662f',
  amazonia: '#2f7d3a',
  insular: '#2b6cd4',
};

/**
 * Marcadores del mapa: atenuados si no pasan los filtros (`visible` es `null` sin filtros) y el elegido
 * al final, para que se dibuje encima de los demás.
 */
export function toPins(
  sites: readonly MapSite[],
  visible: ReadonlySet<string> | null,
  selected: string | null,
): MapPin[] {
  const pins = sites.map((site) => ({
    slug: site.slug,
    name: site.name,
    region: site.region,
    x: site.x,
    y: site.y,
    dimmed: visible !== null && !visible.has(site.slug),
    selected: site.slug === selected,
  }));
  return [...pins.filter((pin) => !pin.selected), ...pins.filter((pin) => pin.selected)];
}

/** GeoJSON de los sitios que genera `scripts/geo/build-map.ts` (FR-010), con el basePath del sitio. */
export const SITES_GEOJSON_URL = '/ViajaCol/geo/sitios.geojson';

/** Ruta con los filtros de Sitios (`?region=&q=`) y, si se pide, el sitio elegido (FR-005). */
export function filtersHref(
  pathname: '/sitios' | '/mapa',
  filters: Pick<CatalogFilters, 'region' | 'query'>,
  selected?: string | null,
): string {
  const params = new URLSearchParams();
  if (filters.region) params.set('region', filters.region);
  if (filters.query.trim()) params.set('q', filters.query.trim());
  if (selected) params.set('sitio', selected);
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}
