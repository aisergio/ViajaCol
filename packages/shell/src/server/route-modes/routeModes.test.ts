// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { type BuildManifests, classifyRoutes, pageTemplates } from './routeModes';

/** Recorte de los manifiestos de un build real (spec 009), con las formas que escribe Next.js 16. */
const manifests: BuildManifests = {
  appPathRoutes: {
    '/[locale]/@modal/(.)sitios/[slug]/page': '/[locale]/(.)sitios/[slug]',
    '/[locale]/@modal/[...rest]/page': '/[locale]/[...rest]',
    '/[locale]/[...rest]/page': '/[locale]/[...rest]',
    '/[locale]/calendario/page': '/[locale]/calendario',
    '/[locale]/entrar/route': '/[locale]/entrar',
    '/[locale]/mi-viaje/[tripId]/page': '/[locale]/mi-viaje/[tripId]',
    '/[locale]/page': '/[locale]',
    '/[locale]/sitios/[slug]/page': '/[locale]/sitios/[slug]',
    '/_global-error/page': '/_global-error',
    '/_not-found/page': '/_not-found',
    '/api/fiestas/route': '/api/fiestas',
    '/api/search-index/[locale]/route': '/api/search-index/[locale]',
  },
  prerender: {
    routes: {
      '/_not-found': { srcRoute: '/_not-found', initialRevalidateSeconds: false },
      '/es': { srcRoute: '/[locale]', initialRevalidateSeconds: false },
      '/en': { srcRoute: '/[locale]', initialRevalidateSeconds: false },
      '/es/calendario': { srcRoute: '/[locale]/calendario', initialRevalidateSeconds: 3600 },
      '/en/calendario': { srcRoute: '/[locale]/calendario', initialRevalidateSeconds: 3600 },
      '/es/sitios/monserrate': {
        srcRoute: '/[locale]/sitios/[slug]',
        initialRevalidateSeconds: false,
      },
      '/en/sitios/monserrate': {
        srcRoute: '/[locale]/sitios/[slug]',
        initialRevalidateSeconds: false,
      },
      '/es/(.)sitios/monserrate': {
        srcRoute: '/[locale]/(.)sitios/[slug]',
        initialRevalidateSeconds: false,
      },
      '/api/search-index/es': {
        srcRoute: '/api/search-index/[locale]',
        initialRevalidateSeconds: false,
      },
      '/api/search-index/en': {
        srcRoute: '/api/search-index/[locale]',
        initialRevalidateSeconds: false,
      },
    },
  },
  bundleStats: [
    { route: '/[locale]/sitios/[slug]', firstLoadUncompressedJsBytes: 788411 },
    { route: '/[locale]/calendario', firstLoadUncompressedJsBytes: 775511 },
  ],
};

describe('classifyRoutes', () => {
  const routes = classifyRoutes(manifests);
  const byRoute = (route: string) => routes.find((entry) => entry.route === route);

  it('las páginas generadas sin revalidación son estáticas, con cuántas se generaron', () => {
    expect(byRoute('/[locale]/sitios/[slug]')).toEqual({
      route: '/[locale]/sitios/[slug]',
      kind: 'page',
      mode: 'static',
      revalidate: null,
      prerendered: 2,
      firstLoadJs: 788411,
    });
    expect(byRoute('/[locale]')?.mode).toBe('static');
  });

  it('las que tienen segundos de revalidación son ISR', () => {
    expect(byRoute('/[locale]/calendario')).toMatchObject({ mode: 'isr', revalidate: 3600 });
  });

  it('las que no se generaron en el build son dinámicas', () => {
    expect(byRoute('/[locale]/mi-viaje/[tripId]')).toMatchObject({
      kind: 'page',
      mode: 'dynamic',
      prerendered: 0,
      firstLoadJs: null,
    });
  });

  it('distingue manejadores (route.ts) y rutas interceptadas', () => {
    expect(byRoute('/[locale]/entrar')).toMatchObject({ kind: 'handler', mode: 'dynamic' });
    expect(byRoute('/api/search-index/[locale]')).toMatchObject({
      kind: 'handler',
      mode: 'static',
    });
    expect(byRoute('/[locale]/(.)sitios/[slug]')).toMatchObject({
      kind: 'intercepted',
      mode: 'static',
    });
  });

  it('deja fuera las rutas internas de Next.js y no repite la ruta del slot paralelo', () => {
    expect(byRoute('/_not-found')).toBeUndefined();
    expect(byRoute('/_global-error')).toBeUndefined();
    expect(routes.filter((entry) => entry.route === '/[locale]/[...rest]')).toHaveLength(1);
  });

  it('ordena por tipo (páginas, interceptadas, manejadores) y luego por ruta', () => {
    expect(routes.map((entry) => entry.route)).toEqual([
      '/[locale]',
      '/[locale]/[...rest]',
      '/[locale]/calendario',
      '/[locale]/mi-viaje/[tripId]',
      '/[locale]/sitios/[slug]',
      '/[locale]/(.)sitios/[slug]',
      '/[locale]/entrar',
      '/api/fiestas',
      '/api/search-index/[locale]',
    ]);
  });

  it('funciona sin las estadísticas de JavaScript', () => {
    const withoutStats = classifyRoutes({ ...manifests, bundleStats: null });
    expect(withoutStats.every((entry) => entry.firstLoadJs === null)).toBe(true);
  });
});

describe('pageTemplates', () => {
  it('devuelve solo las páginas navegables, sin manejadores ni rutas interceptadas', () => {
    expect(pageTemplates(manifests.appPathRoutes)).toEqual([
      '/[locale]',
      '/[locale]/[...rest]',
      '/[locale]/calendario',
      '/[locale]/mi-viaje/[tripId]',
      '/[locale]/sitios/[slug]',
    ]);
  });
});
