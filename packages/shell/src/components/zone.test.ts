import { afterEach, describe, expect, it, vi } from 'vitest';
import { crossZoneHref, currentZone, isCrossZoneRoute } from './zone';

afterEach(() => vi.unstubAllEnvs());

describe('zona de la app', () => {
  it('toma la zona del build y cae en la zona por defecto si no es válida', () => {
    vi.stubEnv('ZONE', 'eventos');
    expect(currentZone()).toBe('eventos');
    vi.stubEnv('ZONE', 'otra');
    expect(currentZone()).toBe('web');
    vi.stubEnv('ZONE', '');
    expect(currentZone()).toBe('web');
  });

  it('sabe qué rutas son de otra zona', () => {
    vi.stubEnv('ZONE', 'web');
    expect(isCrossZoneRoute('/fiestas/carnaval')).toBe(true);
    expect(isCrossZoneRoute('/sitios?region=caribe')).toBe(false);
    vi.stubEnv('ZONE', 'eventos');
    expect(isCrossZoneRoute('/calendario?mes=2027-02')).toBe(false);
    expect(isCrossZoneRoute('/')).toBe(true);
  });

  it('arma la dirección pública con basePath e idioma', () => {
    expect(crossZoneHref('/fiestas', 'es')).toBe('/ViajaCol/fiestas');
    expect(crossZoneHref('/fiestas', 'en')).toBe('/ViajaCol/en/fiestas');
    expect(crossZoneHref('/', 'es')).toBe('/ViajaCol');
    expect(crossZoneHref('/', 'en')).toBe('/ViajaCol/en');
    expect(crossZoneHref('/sitios?region=caribe', 'en')).toBe('/ViajaCol/en/sitios?region=caribe');
  });
});
