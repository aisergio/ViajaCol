import { catalog, getCards, type Locale } from '@viajacol/content';
import mapData from '@viajacol/content/data/geo/departamentos.json';
import { project } from './projection';
import type { MapSite } from './siteMap';

/** Sitios del catálogo con su posición en el mapa (los arma la página en el servidor). */
export function getMapSites(locale: Locale): MapSite[] {
  const cards = new Map(getCards('sitios', locale).map((card) => [card.slug, card]));
  return catalog.sitios.map((site) => {
    const card = cards.get(site.slug);
    const [x, y] = project(site.coords, mapData.projection);
    return {
      slug: site.slug,
      name: card?.name ?? site.slug,
      place: card?.place ?? '',
      summary: card?.summary ?? '',
      region: site.region,
      regionName: card?.regionName ?? site.region,
      x,
      y,
    };
  });
}

export const MAP_SIZE = { width: mapData.width, height: mapData.height } as const;
