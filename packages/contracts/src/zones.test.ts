import { describe, expect, it } from 'vitest';
import {
  BASE_PATH,
  DEFAULT_ZONE,
  ZONE_MAP,
  ZONE_NAMES,
  type ZoneMap,
  assetPrefixFor,
  cloudFrontPatterns,
  healthPath,
  invalidationPaths,
  isCrossZone,
  isZoneName,
  routesPath,
  rumEndpoint,
  speculationRules,
  validateZoneMap,
  zoneForPath,
  zoneForRoute,
} from './zones';

const clone = (): ZoneMap => JSON.parse(JSON.stringify(ZONE_MAP)) as ZoneMap;

describe('mapa de zonas v1', () => {
  it('es válido y declara web como zona por defecto', () => {
    expect(validateZoneMap(ZONE_MAP)).toEqual([]);
    expect(ZONE_MAP.version).toBe(1);
    expect(BASE_PATH).toBe('/ViajaCol');
    expect(DEFAULT_ZONE).toBe('web');
    expect(ZONE_NAMES).toEqual(['web', 'eventos']);
  });

  it('reconoce los nombres de zona', () => {
    expect(isZoneName('eventos')).toBe(true);
    expect(isZoneName('guias')).toBe(false);
    expect(isZoneName(42)).toBe(false);
  });

  it('rechaza nombres inválidos, rutas mal formadas y rutas repetidas', () => {
    const map = clone();
    (map.zones as Record<string, unknown>)['Mala Zona'] = {
      owner: 'x',
      assetPrefix: '/x',
      pages: ['/x/'],
      api: [],
      devPort: 3199,
    };
    map.zones.eventos.pages = ['/fiestas', '/fiestas', 'calendario', '/mapa/*'];
    const problems = validateZoneMap(map).join('\n');
    expect(problems).toContain('nombre de zona inválido: Mala Zona');
    expect(problems).toContain('ruta inválida en Mala Zona: /x/');
    expect(problems).toContain('ruta repetida: /fiestas');
    expect(problems).toContain('ruta inválida en eventos: calendario');
    expect(problems).toContain('ruta inválida en eventos: /mapa/*');
  });

  it('exige que la zona por defecto no reclame rutas ni prefijo', () => {
    const map = clone();
    map.zones.web.pages = ['/sitios'];
    map.zones.web.assetPrefix = '/web-static';
    const problems = validateZoneMap(map).join('\n');
    expect(problems).toContain('la zona por defecto (web) no declara rutas');
    expect(problems).toContain('la zona por defecto (web) no tiene prefijo de recursos');
  });

  it('detecta prefijos, puertos y solapamientos entre zonas', () => {
    const map = clone();
    (map.zones as Record<string, unknown>).guias = {
      owner: 'guias',
      assetPrefix: '/eventos-static',
      pages: ['/fiestas-y-guias'],
      api: ['/api/fiestas/guias'],
      devPort: 3102,
    };
    const problems = validateZoneMap(map).join('\n');
    expect(problems).toContain('prefijo de recursos repetido: /eventos-static');
    expect(problems).toContain('puerto repetido: 3102');
    expect(problems).toContain('/fiestas-y-guias (guias) se solapa con /fiestas (eventos)');
    expect(problems).toContain('/api/fiestas/guias (guias) se solapa con /api/fiestas (eventos)');
    expect(problems).toContain('guias debe reclamar /api/guias para sus rutas de operación');
  });

  it('exige que la zona por defecto exista y que la versión sea 1', () => {
    const map = clone();
    (map as { version: number }).version = 2;
    (map as { defaultZone: string }).defaultZone = 'contenido';
    const problems = validateZoneMap(map).join('\n');
    expect(problems).toContain('versión no soportada: 2');
    expect(problems).toContain('la zona por defecto no existe: contenido');
  });
});

describe('zoneForPath', () => {
  it.each([
    ['/ViajaCol', 'web'],
    ['/ViajaCol/', 'web'],
    ['/ViajaCol/sitios/valle-de-cocora', 'web'],
    ['/ViajaCol/en', 'web'],
    ['/ViajaCol/entrar', 'web'],
    ['/ViajaCol/mi-viaje/abc/calendario', 'web'],
    ['/ViajaCol/fiestas', 'eventos'],
    ['/ViajaCol/fiestas/carnaval-de-barranquilla', 'eventos'],
    ['/ViajaCol/en/fiestas', 'eventos'],
    ['/ViajaCol/en/calendario', 'eventos'],
    ['/ViajaCol/calendario?mes=2027-02', 'eventos'],
    ['/ViajaCol/api/fiestas', 'eventos'],
    ['/ViajaCol/api/eventos/health', 'eventos'],
    ['/ViajaCol/eventos-static/_next/static/chunks/a.js', 'eventos'],
    ['/ViajaCol/_next/static/chunks/a.js', 'web'],
    ['/ViajaCol/api/rum', 'web'],
    // Regla de prefijo, la misma que el patrón `/ViajaCol/fiestas*` de CloudFront (research D-04).
    ['/ViajaCol/fiestasx', 'eventos'],
  ])('%s → %s', (pathname, zone) => {
    expect(zoneForPath(pathname)).toBe(zone);
  });

  it('devuelve null fuera de la ruta base', () => {
    expect(zoneForPath('/otra-cosa')).toBeNull();
    expect(zoneForPath('/ViajaColx/fiestas')).toBeNull();
  });

  it('las rutas de API no llevan prefijo de idioma', () => {
    expect(zoneForPath('/ViajaCol/en/api/fiestas')).toBe('web');
  });
});

describe('zoneForRoute e isCrossZone', () => {
  it('reparte rutas sin idioma ni ruta base, como las de next-intl', () => {
    expect(zoneForRoute('/fiestas/carnaval')).toBe('eventos');
    expect(zoneForRoute('/calendario')).toBe('eventos');
    expect(zoneForRoute('/sitios')).toBe('web');
    expect(zoneForRoute('/')).toBe('web');
  });

  it('sabe si un enlace cruza de zona', () => {
    expect(isCrossZone('web', '/fiestas')).toBe(true);
    expect(isCrossZone('web', '/sitios')).toBe(false);
    expect(isCrossZone('eventos', '/calendario')).toBe(false);
    expect(isCrossZone('eventos', '/mi-viaje')).toBe(true);
  });
});

describe('derivaciones del mapa', () => {
  it('genera los patrones de CloudFront con la regla de prefijo', () => {
    expect(cloudFrontPatterns()).toEqual([
      { zone: 'eventos', kind: 'assets', pattern: '/ViajaCol/eventos-static/_next/static/*' },
      { zone: 'eventos', kind: 'page', pattern: '/ViajaCol/fiestas*' },
      { zone: 'eventos', kind: 'page', pattern: '/ViajaCol/en/fiestas*' },
      { zone: 'eventos', kind: 'page', pattern: '/ViajaCol/calendario*' },
      { zone: 'eventos', kind: 'page', pattern: '/ViajaCol/en/calendario*' },
      { zone: 'eventos', kind: 'api', pattern: '/ViajaCol/api/fiestas*' },
      { zone: 'eventos', kind: 'api', pattern: '/ViajaCol/api/eventos*' },
    ]);
  });

  it('invalida solo las rutas de la zona, salvo la zona por defecto', () => {
    expect(invalidationPaths('web')).toEqual(['/ViajaCol*']);
    expect(invalidationPaths('eventos')).toEqual([
      '/ViajaCol/fiestas*',
      '/ViajaCol/en/fiestas*',
      '/ViajaCol/calendario*',
      '/ViajaCol/en/calendario*',
      '/ViajaCol/api/fiestas*',
      '/ViajaCol/api/eventos*',
    ]);
  });

  it('da las rutas de operación de cada zona', () => {
    expect(rumEndpoint('web')).toBe('/ViajaCol/api/rum');
    expect(rumEndpoint('eventos')).toBe('/ViajaCol/api/eventos/rum');
    expect(healthPath('web')).toBe('/ViajaCol/api/health');
    expect(healthPath('eventos')).toBe('/ViajaCol/api/eventos/health');
    expect(routesPath('web')).toBe('/ViajaCol/api/rutas');
    expect(routesPath('eventos')).toBe('/ViajaCol/api/eventos/rutas');
    expect(assetPrefixFor('web')).toBeUndefined();
    expect(assetPrefixFor('eventos')).toBe('/ViajaCol/eventos-static');
  });
});

describe('speculationRules', () => {
  it('en web prepara las páginas de eventos con intención moderada', () => {
    const rules = speculationRules('web');
    expect(rules.prerender).toHaveLength(1);
    const [rule] = rules.prerender;
    expect(rule?.eagerness).toBe('moderate');
    const json = JSON.stringify(rule);
    expect(json).toContain('/ViajaCol/fiestas*');
    expect(json).toContain('/ViajaCol/en/calendario*');
    expect(json).not.toContain('/ViajaCol/sitios');
  });

  it('en eventos prepara el resto del sitio menos sus rutas y las privadas', () => {
    const rule = speculationRules('eventos').prerender[0];
    const where = rule?.where as { and: [unknown, { not: { or: { href_matches: string }[] } }] };
    expect(where.and[0]).toEqual({ href_matches: '/ViajaCol*' });
    const excluded = where.and[1].not.or.map((item) => item.href_matches);
    expect(excluded).toEqual(
      expect.arrayContaining([
        '/ViajaCol/fiestas*',
        '/ViajaCol/en/fiestas*',
        '/ViajaCol/calendario*',
        '/ViajaCol/api/*',
        '/ViajaCol/entrar*',
        '/ViajaCol/en/entrar*',
        '/ViajaCol/salir*',
        '/ViajaCol/cuenta*',
        '/ViajaCol/mi-viaje*',
        '/ViajaCol/en/mi-viaje*',
      ]),
    );
  });
});
