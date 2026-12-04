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
  });
});
