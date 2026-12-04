import zonesJson from '../zones.json';

/**
 * Mapa de zonas v1 (spec 014, contracts/zonas.md). Es la fuente única del reparto por ruta: lo leen
 * Terraform (comportamientos de CloudFront), el pipeline (qué publicar, qué invalidar), el enrutador local
 * y, desde aquí, los enlaces entre zonas y las reglas de precarga. Todas las funciones son puras.
 */
export type ZoneName = keyof typeof zonesJson.zones;

export interface ZoneSpec {
  /** Equipo responsable (gobernanza). */
  owner: string;
  /** Prefijo de los recursos sin basePath; `null` en la zona por defecto. */
  assetPrefix: string | null;
  /** Rutas de página sin idioma ni basePath. */
  pages: string[];
  /** Rutas de API sin basePath. */
  api: string[];
  /** Puerto de la app detrás del enrutador local. */
  devPort: number;
}

export interface ZoneMap {
  version: number;
  basePath: string;
  defaultZone: ZoneName;
  zones: Record<ZoneName, ZoneSpec>;
}

export const ZONE_MAP: ZoneMap = zonesJson as ZoneMap;
export const BASE_PATH = ZONE_MAP.basePath;
export const DEFAULT_ZONE: ZoneName = ZONE_MAP.defaultZone;
export const ZONE_NAMES = Object.keys(ZONE_MAP.zones) as [ZoneName, ...ZoneName[]];

const NAME = /^[a-z][a-z0-9-]*$/;
const ROUTE = /^\/[a-z0-9-]+(?:\/[a-z0-9-]+)*$/;
const ENGLISH = '/en';

/** Rutas privadas o con efectos: nunca se preparan por adelantado (FR-009). */
const NEVER_PRERENDER = ['/entrar', '/salir', '/cuenta', '/mi-viaje'] as const;

export function isZoneName(value: unknown): value is ZoneName {
  return typeof value === 'string' && Object.hasOwn(ZONE_MAP.zones, value);
}

type Entry = [string, ZoneSpec];
const entries = (map: ZoneMap) => Object.entries(map.zones) as Entry[];

/** Problemas del mapa (vacío si es válido). Lo usa la prueba del contrato; el build no lo necesita. */
export function validateZoneMap(map: ZoneMap): string[] {
  const problems: string[] = [];
  if (map.version !== 1) problems.push(`versión no soportada: ${map.version}`);
  const zones = entries(map);
  const fallback = map.zones[map.defaultZone] as ZoneSpec | undefined;
  if (!fallback) problems.push(`la zona por defecto no existe: ${map.defaultZone}`);
  else {
    if (fallback.pages.length > 0 || fallback.api.length > 0)
      problems.push(`la zona por defecto (${map.defaultZone}) no declara rutas`);
    if (fallback.assetPrefix !== null)
      problems.push(`la zona por defecto (${map.defaultZone}) no tiene prefijo de recursos`);
  }

  const claimed: { route: string; zone: string }[] = [];
  const prefixes = new Set<string>();
  const ports = new Set<number>();
  for (const [name, zone] of zones) {
    if (!NAME.test(name)) problems.push(`nombre de zona inválido: ${name}`);
    for (const route of [...zone.pages, ...zone.api]) {
      if (!ROUTE.test(route)) problems.push(`ruta inválida en ${name}: ${route}`);
      if (claimed.some((item) => item.route === route)) problems.push(`ruta repetida: ${route}`);
      else claimed.push({ route, zone: name });
    }
    if (zone.assetPrefix !== null) {
      if (prefixes.has(zone.assetPrefix))
        problems.push(`prefijo de recursos repetido: ${zone.assetPrefix}`);
      prefixes.add(zone.assetPrefix);
    }
    if (ports.has(zone.devPort)) problems.push(`puerto repetido: ${zone.devPort}`);
    ports.add(zone.devPort);
    if (name !== map.defaultZone && !zone.api.includes(`/api/${name}`))
      problems.push(`${name} debe reclamar /api/${name} para sus rutas de operación`);
  }

  // Con la regla de prefijo, una ruta que empieza por la de otra zona quedaría en la zona equivocada.
  for (const a of claimed) {
    for (const b of claimed) {
      if (a.zone !== b.zone && a.route !== b.route && a.route.startsWith(b.route))
        problems.push(`${a.route} (${a.zone}) se solapa con ${b.route} (${b.zone})`);
    }
  }
  return problems;
}

/**
 * Zona de una ruta pública con basePath (por ejemplo `/ViajaCol/en/fiestas/carnaval`), con la misma regla
 * de prefijo que los patrones `r*` de CloudFront. `null` si la ruta no es del sitio.
 */
export function zoneForPath(pathname: string, map: ZoneMap = ZONE_MAP): ZoneName | null {
  const path = pathname.split(/[?#]/, 1)[0] ?? '';
  if (path !== map.basePath && !path.startsWith(`${map.basePath}/`)) return null;
  const rest = path.slice(map.basePath.length) || '/';

  for (const [name, zone] of entries(map)) {
    if (zone.assetPrefix && (rest === zone.assetPrefix || rest.startsWith(`${zone.assetPrefix}/`)))
      return name as ZoneName;
    if (zone.api.some((route) => rest.startsWith(route))) return name as ZoneName;
  }
  const page =
    rest === ENGLISH || rest.startsWith(`${ENGLISH}/`) ? rest.slice(ENGLISH.length) || '/' : rest;
  for (const [name, zone] of entries(map)) {
    if (zone.pages.some((route) => page.startsWith(route))) return name as ZoneName;
  }
  return map.defaultZone;
}

/** Zona de una ruta sin idioma ni basePath, como las que reciben los enlaces de next-intl. */
export function zoneForRoute(route: string, map: ZoneMap = ZONE_MAP): ZoneName {
  const normalized = route.startsWith('/') ? route : `/${route}`;
  return (
    zoneForPath(`${map.basePath}${normalized === '/' ? '' : normalized}`, map) ?? map.defaultZone
  );
}

/** ¿El enlace a `route` sale de la zona `from`? Entonces debe cargar el documento completo (FR-008). */
export function isCrossZone(from: ZoneName, route: string, map: ZoneMap = ZONE_MAP): boolean {
  return zoneForRoute(route, map) !== from;
}

export interface CloudFrontPattern {
  zone: ZoneName;
  kind: 'assets' | 'page' | 'api';
  pattern: string;
}

/** Patrones de CloudFront de las zonas distintas de la por defecto (research D-04). */
export function cloudFrontPatterns(map: ZoneMap = ZONE_MAP): CloudFrontPattern[] {
  const result: CloudFrontPattern[] = [];
  for (const [name, zone] of entries(map)) {
    if (name === map.defaultZone) continue;
    const zoneName = name as ZoneName;
    if (zone.assetPrefix)
      result.push({
        zone: zoneName,
        kind: 'assets',
        pattern: `${map.basePath}${zone.assetPrefix}/_next/static/*`,
      });
    for (const route of zone.pages) {
      result.push({ zone: zoneName, kind: 'page', pattern: `${map.basePath}${route}*` });
      result.push({ zone: zoneName, kind: 'page', pattern: `${map.basePath}${ENGLISH}${route}*` });
    }
    for (const route of zone.api)
      result.push({ zone: zoneName, kind: 'api', pattern: `${map.basePath}${route}*` });
  }
  return result;
}

/** Rutas que invalida la publicación de una zona. La zona por defecto no puede enumerar las suyas. */
export function invalidationPaths(zone: ZoneName, map: ZoneMap = ZONE_MAP): string[] {
  if (zone === map.defaultZone) return [`${map.basePath}*`];
  return cloudFrontPatterns(map)
    .filter((item) => item.zone === zone && item.kind !== 'assets')
    .map((item) => item.pattern);
}

const operation = (zone: ZoneName, name: string, fallback: string, map: ZoneMap) =>
  zone === map.defaultZone
    ? `${map.basePath}/api/${fallback}`
    : `${map.basePath}/api/${zone}/${name}`;

/** Ruta del RUM de cada zona (contracts/rum.md). */
export const rumEndpoint = (zone: ZoneName, map: ZoneMap = ZONE_MAP) =>
  operation(zone, 'rum', 'rum', map);
/** Salud y commit publicado de cada zona (contracts/api-eventos.md). */
export const healthPath = (zone: ZoneName, map: ZoneMap = ZONE_MAP) =>
  operation(zone, 'health', 'health', map);
/** Modos de renderizado del build de cada zona (spec 011 y contracts/api-eventos.md). */
export const routesPath = (zone: ZoneName, map: ZoneMap = ZONE_MAP) =>
  operation(zone, 'rutas', 'rutas', map);

/** `assetPrefix` de Next.js para la zona (incluye basePath), o `undefined` en la zona por defecto. */
export function assetPrefixFor(zone: ZoneName, map: ZoneMap = ZONE_MAP): string | undefined {
  const prefix = map.zones[zone].assetPrefix;
  return prefix ? `${map.basePath}${prefix}` : undefined;
}

type Match = { href_matches: string };
export interface SpeculationRule {
  where: unknown;
  eagerness: 'moderate';
}
export interface SpeculationRulesDoc {
  prerender: SpeculationRule[];
}

const pagePatterns = (zone: ZoneSpec, basePath: string): Match[] =>
  zone.pages.flatMap((route) => [
    { href_matches: `${basePath}${route}*` },
    { href_matches: `${basePath}${ENGLISH}${route}*` },
  ]);

/**
 * Reglas de Speculation Rules de una zona (research D-06): preparan las páginas de las otras zonas con
 * intención moderada, nunca las privadas ni las de la propia zona (esas las navega Next.js sin recargar).
 */
export function speculationRules(zone: ZoneName, map: ZoneMap = ZONE_MAP): SpeculationRulesDoc {
  const never: Match[] = [
    { href_matches: `${map.basePath}/api/*` },
    ...NEVER_PRERENDER.flatMap((route) => [
      { href_matches: `${map.basePath}${route}*` },
      { href_matches: `${map.basePath}${ENGLISH}${route}*` },
    ]),
  ];
  let where: unknown;
  if (zone === map.defaultZone) {
    const others = entries(map)
      .filter(([name]) => name !== zone)
      .flatMap(([, spec]) => pagePatterns(spec, map.basePath));
    where = { and: [{ or: others }, { not: { or: never } }] };
  } else {
    const own = pagePatterns(map.zones[zone], map.basePath);
    where = { and: [{ href_matches: `${map.basePath}*` }, { not: { or: [...own, ...never] } }] };
  }
  return { prerender: [{ where, eagerness: 'moderate' }] };
}
