import {
  BASE_PATH,
  DEFAULT_ZONE,
  isCrossZone,
  isZoneName,
  type ZoneName,
} from '@viajacol/contracts/zones';

/**
 * Zona de la app que se está ejecutando (spec 014). Next.js reemplaza `process.env.ZONE` en el build con
 * el valor de `env.ZONE` de su next.config, en el servidor y en el navegador.
 */
export function currentZone(): ZoneName {
  const zone = process.env.ZONE;
  return isZoneName(zone) ? zone : DEFAULT_ZONE;
}

/** ¿La ruta (sin idioma ni basePath, como las de next-intl) pertenece a otra zona? */
export function isCrossZoneRoute(route: string): boolean {
  return isCrossZone(currentZone(), route);
}

/**
 * Dirección pública de una ruta de next-intl para un `<a>` entre zonas: agrega el basePath y el prefijo
 * de idioma, que el `Link` de Next.js agregaría solo dentro de su propia zona.
 */
export function crossZoneHref(route: string, locale: string): string {
  const prefix = locale === 'en' ? '/en' : '';
  const path = route === '/' ? '' : route.startsWith('/?') ? route.slice(1) : route;
  return `${BASE_PATH}${prefix}${path}`;
}
