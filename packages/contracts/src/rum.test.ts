import { describe, expect, it } from 'vitest';
import { MAX_VALUES, RUM_MAX_NAVIGATIONS, rumBeaconSchema } from './rum';

const nav = { path: '/calendario', type: 'navigate', metrics: { LCP: 1830, CLS: 0.02 } } as const;

describe('contrato rum v1', () => {
  it('acepta envíos con y sin zona (el campo zone es nuevo y opcional)', () => {
    expect(rumBeaconSchema.safeParse({ v: 1, navs: [nav] }).success).toBe(true);
    expect(rumBeaconSchema.parse({ v: 1, zone: 'eventos', navs: [nav] }).zone).toBe('eventos');
    // La tercera zona mide con su propia dimensión Zone (spec 015, FR-018).
    expect(rumBeaconSchema.parse({ v: 1, zone: 'guias', navs: [nav] }).zone).toBe('guias');
  });

  it('rechaza zonas fuera del mapa, campos extra y versiones distintas', () => {
    expect(rumBeaconSchema.safeParse({ v: 1, zone: 'pasaporte', navs: [nav] }).success).toBe(false);
    expect(rumBeaconSchema.safeParse({ v: 1, navs: [nav], extra: true }).success).toBe(false);
    expect(rumBeaconSchema.safeParse({ v: 2, navs: [nav] }).success).toBe(false);
  });

  it('acota rutas, métricas y navegaciones', () => {
    const withQuery = { ...nav, path: '/calendario?mes=2' };
    const tooBig = { ...nav, metrics: { LCP: MAX_VALUES.LCP + 1 } };
    const empty = { ...nav, metrics: {} };
    for (const item of [withQuery, tooBig, empty]) {
      expect(rumBeaconSchema.safeParse({ v: 1, navs: [item] }).success).toBe(false);
    }
    const many = Array.from({ length: RUM_MAX_NAVIGATIONS + 1 }, () => nav);
    expect(rumBeaconSchema.safeParse({ v: 1, navs: many }).success).toBe(false);
  });
});
