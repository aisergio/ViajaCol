// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { routeTemplate, rumPayloadSchema, toEmfLine } from './rum';

const templates = [
  '/[locale]',
  '/[locale]/[...rest]',
  '/[locale]/calendario',
  '/[locale]/cuenta',
  '/[locale]/cuenta/confirmar',
  '/[locale]/mi-viaje',
  '/[locale]/mi-viaje/[tripId]',
  '/[locale]/sitios/[slug]',
  '/[locale]/viaje/[shareId]',
];

describe('rumPayloadSchema', () => {
  const valid = {
    v: 1,
    navs: [{ path: '/sitios/monserrate', type: 'navigate', metrics: { LCP: 1500, CLS: 0.02 } }],
  };

  it('acepta un envío con métricas conocidas en su rango', () => {
    expect(rumPayloadSchema.safeParse(valid).success).toBe(true);
  });

  it.each([
    ['otra versión', { ...valid, v: 2 }],
    ['sin navegaciones', { v: 1, navs: [] }],
    ['más de 10 navegaciones', { v: 1, navs: Array.from({ length: 11 }, () => valid.navs[0]) }],
    ['una métrica desconocida', { v: 1, navs: [{ ...valid.navs[0], metrics: { FID: 10 } }] }],
    ['sin métricas', { v: 1, navs: [{ ...valid.navs[0], metrics: {} }] }],
    ['un valor negativo', { v: 1, navs: [{ ...valid.navs[0], metrics: { LCP: -1 } }] }],
    ['un CLS imposible', { v: 1, navs: [{ ...valid.navs[0], metrics: { CLS: 51 } }] }],
    ['una página sin barra inicial', { v: 1, navs: [{ ...valid.navs[0], path: 'sitios' }] }],
    ['una página con consulta', { v: 1, navs: [{ ...valid.navs[0], path: '/sitios?q=a' }] }],
    ['un tipo de navegación desconocido', { v: 1, navs: [{ ...valid.navs[0], type: 'hack' }] }],
    ['campos de más', { ...valid, extra: true }],
  ])('rechaza %s', (_name, payload) => {
    expect(rumPayloadSchema.safeParse(payload).success).toBe(false);
  });
});

describe('routeTemplate', () => {
  it('convierte la página en la plantilla del build, con su idioma', () => {
    expect(routeTemplate('/sitios/monserrate', templates)).toEqual({
      route: '/[locale]/sitios/[slug]',
      locale: 'es',
    });
    expect(routeTemplate('/en/sitios/monserrate', templates)).toEqual({
      route: '/[locale]/sitios/[slug]',
      locale: 'en',
    });
    expect(routeTemplate('/', templates)).toEqual({ route: '/[locale]', locale: 'es' });
    expect(routeTemplate('/en', templates)).toEqual({ route: '/[locale]', locale: 'en' });
  });

  it('nunca devuelve identificadores de viajes ni de enlaces compartidos', () => {
    expect(routeTemplate('/mi-viaje/0b0f6c2e-1111-2222-3333-444455556666', templates).route).toBe(
      '/[locale]/mi-viaje/[tripId]',
    );
    expect(routeTemplate('/en/viaje/AbCdEfGhIjKlMnOpQrStUv/', templates).route).toBe(
      '/[locale]/viaje/[shareId]',
    );
  });

  it('prefiere los segmentos fijos y deja el comodín para el final', () => {
    expect(routeTemplate('/cuenta/confirmar', templates).route).toBe('/[locale]/cuenta/confirmar');
    expect(routeTemplate('/mi-viaje', templates).route).toBe('/[locale]/mi-viaje');
    expect(routeTemplate('/no/existe', templates).route).toBe('/[locale]/[...rest]');
  });

  it('sin plantillas del build registra «other»', () => {
    expect(routeTemplate('/sitios/monserrate', [])).toEqual({ route: 'other', locale: 'es' });
  });
});

describe('toEmfLine', () => {
  it('escribe una línea EMF con la dimensión Zone y solo las métricas presentes', () => {
    const line = toEmfLine(
      { path: '/en/sitios/monserrate', type: 'navigate', metrics: { LCP: 1500.4, CLS: 0.31 } },
      { route: '/[locale]/sitios/[slug]', locale: 'en' },
      1764522000000,
    );
    expect(line).not.toContain('\n');
    expect(JSON.parse(line)).toEqual({
      _aws: {
        Timestamp: 1764522000000,
        CloudWatchMetrics: [
          {
            Namespace: 'ViajaCol/RUM',
            Dimensions: [['Zone']],
            Metrics: [
              { Name: 'LCP', Unit: 'Milliseconds' },
              { Name: 'CLS', Unit: 'None' },
            ],
          },
        ],
      },
      Zone: 'web',
      LCP: 1500,
      CLS: 0.31,
      rating_LCP: 'good',
      rating_CLS: 'poor',
      route: '/[locale]/sitios/[slug]',
      locale: 'en',
      navigation: 'navigate',
      event: 'rum',
    });
  });

  it('no incluye la página concreta (solo la plantilla)', () => {
    const line = toEmfLine(
      { path: '/viaje/AbCdEfGhIjKlMnOpQrStUv', type: 'navigate', metrics: { TTFB: 90 } },
      { route: '/[locale]/viaje/[shareId]', locale: 'es' },
      0,
    );
    expect(line).not.toContain('AbCdEfGhIjKlMnOpQrStUv');
  });
});
