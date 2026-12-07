import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as scripts from '../../../scripts/lib/zones.mjs';
import {
  ZONE_MAP,
  ZONE_NAMES,
  healthPath,
  invalidationPaths,
  routesPath,
  rumEndpoint,
  zoneForPath,
} from './zones';

// Los scripts de Node (pipeline y enrutador local) repiten las reglas de zones.ts en JavaScript: esta
// prueba garantiza que el borde, el pipeline y la app nunca repartan distinto (spec 014, FR-004).
const map = scripts.loadZoneMap();

describe('paridad entre zones.ts y scripts/lib/zones.mjs', () => {
  it('leen el mismo mapa', () => {
    expect(map).toEqual(ZONE_MAP);
  });

  it.each([
    '/ViajaCol',
    '/ViajaCol/',
    '/ViajaCol/en',
    '/ViajaCol/entrar',
    '/ViajaCol/fiestas',
    '/ViajaCol/fiestas/carnaval?x=1',
    '/ViajaCol/en/calendario',
    '/ViajaCol/api/fiestas',
    '/ViajaCol/api/eventos/rum',
    '/ViajaCol/eventos-static/_next/static/a.js',
    '/ViajaCol/_next/static/a.js',
    '/ViajaCol/en/api/fiestas',
    '/ViajaCol/guias',
    '/ViajaCol/en/guias/caribe',
    '/ViajaCol/api/guias/health',
    '/ViajaCol/guias-static/_next/static/a.js',
    '/otra',
  ])('reparten igual %s', (pathname) => {
    expect(scripts.zoneForPath(map, pathname)).toBe(zoneForPath(pathname));
  });

  it.each(ZONE_NAMES)('derivan las mismas rutas de operación e invalidación para %s', (zone) => {
    expect(scripts.invalidationPaths(map, zone)).toEqual(invalidationPaths(zone));
    expect(scripts.healthPath(map, zone)).toBe(healthPath(zone));
    expect(scripts.rumPath(map, zone)).toBe(rumEndpoint(zone));
    expect(scripts.routesPath(map, zone)).toBe(routesPath(zone));
  });

  it('dan la clave de S3 de los recursos de cada zona', () => {
    expect(scripts.staticKeyPrefix(map, 'web')).toBe('ViajaCol');
    expect(scripts.staticKeyPrefix(map, 'eventos')).toBe('ViajaCol/eventos-static');
    expect(scripts.staticKeyPrefix(map, 'guias')).toBe('ViajaCol/guias-static');
  });
});

describe('orden de los comportamientos de CloudFront', () => {
  // `/ViajaCol/guias*` (páginas) también coincide con `/ViajaCol/guias-static/...` (recursos). CloudFront
  // usa la primera coincidencia, así que el bloque de recursos de las zonas debe ir antes que el de sus
  // rutas en cdn.tf; si alguien los invierte, los scripts de guías llegarían a su función y no a S3
  // (spec 015, research D-02).
  it('cdn.tf declara los recursos de las zonas antes que sus rutas', () => {
    const cdn = readFileSync(new URL('../../../infra/live/cdn.tf', import.meta.url), 'utf8');
    const assets = cdn.indexOf('for_each = local.zone_asset_behaviors');
    const routes = cdn.indexOf('for_each = local.zone_route_behaviors');
    expect(assets).toBeGreaterThan(-1);
    expect(routes).toBeGreaterThan(-1);
    expect(assets).toBeLessThan(routes);
  });
});
