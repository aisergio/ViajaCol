/**
 * GeoJSON de los sitios del catálogo (spec 008, FR-010). Sin dependencias en tiempo de ejecución: lo
 * usan el script que escribe `public/geo/sitios.geojson` y la prueba que verifica que no se desfase.
 */
import type { SiteEntry } from '@viajacol/content';

export type SitesGeoJson = {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    id: string;
    geometry: { type: 'Point'; coordinates: [longitude: number, latitude: number] };
    properties: {
      slug: string;
      region: SiteEntry['region'];
      department: string;
      municipality: string;
      kind: SiteEntry['kind'];
      name_es: string;
      name_en: string;
    };
  }>;
};

/** RFC 7946: las posiciones van como `[longitud, latitud]`; el catálogo guarda `[latitud, longitud]`. */
export function buildSitesGeoJson(sites: readonly SiteEntry[]): SitesGeoJson {
  return {
    type: 'FeatureCollection',
    features: sites.map((site) => ({
      type: 'Feature',
      id: site.slug,
      geometry: { type: 'Point', coordinates: [site.coords[1], site.coords[0]] },
      properties: {
        slug: site.slug,
        region: site.region,
        department: site.department,
        municipality: site.municipality,
        kind: site.kind,
        name_es: site.es.name,
        name_en: site.en.name,
      },
    })),
  };
}
