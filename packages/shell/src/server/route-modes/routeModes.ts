import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * Modos de renderizado del build que está corriendo (spec 011, research D-03). Next.js deja en `.next/`
 * la lista de rutas del App Router y las páginas que generó en el build; los dos manifiestos viajan en
 * la salida standalone (los lista `required-server-files.json`). Las estadísticas de JavaScript por
 * ruta las copia `build-web.sh` y son opcionales.
 */
export type RouteKind = 'page' | 'handler' | 'intercepted';
export type RenderMode = 'static' | 'isr' | 'dynamic';

export type RouteMode = {
  route: string;
  kind: RouteKind;
  mode: RenderMode;
  /** Segundos de ISR; `null` si la ruta no se regenera. */
  revalidate: number | null;
  /** Páginas generadas en el build (cada idioma cuenta). */
  prerendered: number;
  /** JavaScript de la primera carga, sin comprimir; solo para páginas. */
  firstLoadJs: number | null;
};

export type BuildManifests = {
  /** `app-path-routes-manifest.json`: archivo de la ruta (…/page o …/route) → plantilla. */
  appPathRoutes: Record<string, string>;
  /** `prerender-manifest.json`: cada página generada con su plantilla y su revalidación. */
  prerender: {
    routes: Record<string, { srcRoute?: string | null; initialRevalidateSeconds?: number | false }>;
  };
  /** `diagnostics/route-bundle-stats.json`. */
  bundleStats?: readonly { route: string; firstLoadUncompressedJsBytes?: number }[] | null;
};

/** Rutas propias de Next.js (errores globales y la 404 genérica): no son parte del sitio. */
const INTERNAL_ROUTES = new Set(['/_global-error', '/_not-found']);
const KIND_ORDER: Record<RouteKind, number> = { page: 0, intercepted: 1, handler: 2 };

function kindOf(file: string, route: string): RouteKind {
  if (file.endsWith('/route')) return 'handler';
  return route.includes('(.)') ? 'intercepted' : 'page';
}

export function classifyRoutes({
  appPathRoutes,
  prerender,
  bundleStats,
}: BuildManifests): RouteMode[] {
  const kinds = new Map<string, RouteKind>();
  for (const [file, route] of Object.entries(appPathRoutes)) {
    if (!INTERNAL_ROUTES.has(route) && !kinds.has(route)) kinds.set(route, kindOf(file, route));
  }

  const generated = new Map<string, { count: number; revalidate: number | null }>();
  for (const [page, entry] of Object.entries(prerender.routes)) {
    const route = entry.srcRoute ?? page;
    const current = generated.get(route) ?? { count: 0, revalidate: null };
    const seconds = entry.initialRevalidateSeconds;
    generated.set(route, {
      count: current.count + 1,
      revalidate: typeof seconds === 'number' ? seconds : current.revalidate,
    });
  }

  const jsBytes = new Map(
    (bundleStats ?? []).map((entry) => [entry.route, entry.firstLoadUncompressedJsBytes ?? null]),
  );

  return [...kinds]
    .map(([route, kind]): RouteMode => {
      const build = generated.get(route);
      const mode: RenderMode = !build ? 'dynamic' : build.revalidate === null ? 'static' : 'isr';
      return {
        route,
        kind,
        mode,
        revalidate: build?.revalidate ?? null,
        prerendered: build?.count ?? 0,
        firstLoadJs: jsBytes.get(route) ?? null,
      };
    })
    .sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || (a.route < b.route ? -1 : 1));
}

/** Plantillas de las páginas navegables: las usa el RUM para no registrar identificadores. */
export function pageTemplates(appPathRoutes: Record<string, string>): string[] {
  const pages = new Set<string>();
  for (const [file, route] of Object.entries(appPathRoutes)) {
    if (!INTERNAL_ROUTES.has(route) && kindOf(file, route) === 'page') pages.add(route);
  }
  return [...pages].sort();
}

// La carpeta del build se resuelve al pedirla: así el rastreo de archivos del build no intenta
// incluir el proyecto entero en el paquete (`turbopackIgnore`).
const nextDir = () => path.join(/* turbopackIgnore: true */ process.cwd(), '.next');

async function readJson<T>(file: string): Promise<T> {
  return JSON.parse(await readFile(path.join(nextDir(), file), 'utf8')) as T;
}

let routeModes: Promise<RouteMode[]> | undefined;
let appRoutes: Promise<Record<string, string>> | undefined;

function loadAppPathRoutes(): Promise<Record<string, string>> {
  appRoutes ??= readJson<Record<string, string>>('app-path-routes-manifest.json').catch((error) => {
    appRoutes = undefined;
    throw error;
  });
  return appRoutes;
}

/** Rutas del build clasificadas; se leen una vez por instancia (el build no cambia mientras corre). */
export function loadRouteModes(): Promise<RouteMode[]> {
  routeModes ??= Promise.all([
    loadAppPathRoutes(),
    readJson<BuildManifests['prerender']>('prerender-manifest.json'),
    readJson<BuildManifests['bundleStats']>('diagnostics/route-bundle-stats.json').catch(
      () => null,
    ),
  ])
    .then(([appPathRoutes, prerender, bundleStats]) =>
      classifyRoutes({ appPathRoutes, prerender, bundleStats }),
    )
    .catch((error) => {
      routeModes = undefined;
      throw error;
    });
  return routeModes;
}

export async function loadPageTemplates(): Promise<string[]> {
  return pageTemplates(await loadAppPathRoutes());
}
