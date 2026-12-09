/**
 * Mapa de zonas para los scripts de Node (spec 014): pipeline, enrutador local y pruebas de humo. Repite
 * en JavaScript las reglas de `packages/contracts/src/zones.ts`; la prueba
 * `packages/contracts/src/zones-scripts.test.ts` comprueba que ambas den lo mismo.
 */
import fs from 'node:fs';
import path from 'node:path';

export const ROOT = path.resolve(import.meta.dirname, '../..');
const ENGLISH = '/en';

export function loadZoneMap(file = path.join(ROOT, 'packages/contracts/zones.json')) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

export const zoneNames = (map) => Object.keys(map.zones);

/** Puertos que pueden usar las apps de las zonas en el PC (enrutador y lanzador locales). */
const LOCAL_PORTS = Array.from({ length: 900 }, (_, index) => 3100 + index);

/**
 * Puerto local de una zona, solo si está entre 3100 y 3999. El valor devuelto sale de la lista fija y no
 * del archivo: el enrutador nunca se conecta a otro puerto aunque alguien edite el mapa de zonas.
 */
export function localPort(value) {
  const port = LOCAL_PORTS.find((candidate) => candidate === Number(value));
  if (port === undefined) throw new Error(`Puerto local fuera del rango 3100-3999: ${value}`);
  return port;
}

/** Zona de una ruta pública con basePath (regla de prefijo, como los patrones `r*` de CloudFront). */
export function zoneForPath(map, pathname) {
  const pathOnly = pathname.split(/[?#]/, 1)[0] ?? '';
  if (pathOnly !== map.basePath && !pathOnly.startsWith(`${map.basePath}/`)) return null;
  const rest = pathOnly.slice(map.basePath.length) || '/';
  for (const [name, zone] of Object.entries(map.zones)) {
    if (zone.assetPrefix && (rest === zone.assetPrefix || rest.startsWith(`${zone.assetPrefix}/`)))
      return name;
    if (zone.api.some((route) => rest.startsWith(route))) return name;
  }
  const page =
    rest === ENGLISH || rest.startsWith(`${ENGLISH}/`) ? rest.slice(ENGLISH.length) || '/' : rest;
  for (const [name, zone] of Object.entries(map.zones)) {
    if (zone.pages.some((route) => page.startsWith(route))) return name;
  }
  return map.defaultZone;
}

/** Rutas que invalida la publicación de una zona (la zona por defecto invalida todo el sitio). */
export function invalidationPaths(map, zone) {
  if (zone === map.defaultZone) return [`${map.basePath}*`];
  const spec = map.zones[zone];
  return [
    ...spec.pages.flatMap((route) => [
      `${map.basePath}${route}*`,
      `${map.basePath}${ENGLISH}${route}*`,
    ]),
    ...spec.api.map((route) => `${map.basePath}${route}*`),
  ];
}

const operation = (map, zone, name) =>
  zone === map.defaultZone ? `${map.basePath}/api/${name}` : `${map.basePath}/api/${zone}/${name}`;

export const healthPath = (map, zone) => operation(map, zone, 'health');
export const rumPath = (map, zone) => operation(map, zone, 'rum');
export const routesPath = (map, zone) => operation(map, zone, 'rutas');

/** Carpeta pública de los recursos con hash de la zona (sin la barra inicial), como clave de S3. */
export function staticKeyPrefix(map, zone) {
  const prefix = map.zones[zone].assetPrefix;
  return `${map.basePath.slice(1)}${prefix ?? ''}`;
}

/** Archivos que obligan a publicar todas las zonas: código compartido y la propia publicación. */
const SHARED = [
  /^packages\//,
  /^package(-lock)?\.json$/,
  /^scripts\/build\//,
  /^scripts\/deploy\//,
  /^scripts\/lib\//,
  /^\.github\/workflows\/deploy\.yml$/,
];

/** Zonas que publica un cambio (contracts/zonas.md § Pipeline), en el orden del mapa. */
export function zonesForFiles(map, files) {
  const names = zoneNames(map);
  const changed = new Set();
  for (const raw of files) {
    const file = raw.split(String.fromCharCode(92)).join('/');
    if (SHARED.some((rule) => rule.test(file))) return names;
    const match = /^apps\/([^/]+)\//.exec(file);
    if (match && names.includes(match[1])) changed.add(match[1]);
  }
  return names.filter((name) => changed.has(name));
}
