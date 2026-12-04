import { queryOptions } from '@tanstack/react-query';
import { routesPath, ZONE_NAMES, type ZoneName } from '@viajacol/contracts/zones';
import { z } from 'zod';

export const routeModeSchema = z.object({
  route: z.string(),
  kind: z.enum(['page', 'handler', 'intercepted']),
  mode: z.enum(['static', 'isr', 'dynamic']),
  revalidate: z.number().nullable(),
  prerendered: z.number(),
  firstLoadJs: z.number().nullable(),
});
export const routeModesResponseSchema = z.object({
  version: z.string(),
  // Nuevo y opcional (spec 014): compatible con las respuestas de antes.
  zone: z.string().optional(),
  routes: z.array(routeModeSchema),
});
export type RouteModeRow = z.infer<typeof routeModeSchema>;
export type ZoneRoutes = { zone: ZoneName; version: string; routes: RouteModeRow[] };
export type RouteModesData = { zones: ZoneRoutes[]; missing: ZoneName[] };

async function fetchZone(zone: ZoneName, signal?: AbortSignal): Promise<ZoneRoutes> {
  const response = await fetch(routesPath(zone), { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = routeModesResponseSchema.parse(await response.json());
  return { zone, version: data.version, routes: data.routes };
}

/**
 * Rutas del build de todas las zonas (spec 011; spec 014, US6). Cada zona publica las suyas en su propia
 * ruta y el navegador las combina: integración en el cliente de datos de dos dominios. Si una zona no
 * responde, se muestran las demás y se dice cuál falta; solo es un error si no responde ninguna.
 */
export async function loadRouteModes(
  signal?: AbortSignal,
  zones: readonly ZoneName[] = ZONE_NAMES,
): Promise<RouteModesData> {
  const results = await Promise.allSettled(zones.map((zone) => fetchZone(zone, signal)));
  const loaded = results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []));
  if (loaded.length === 0) throw new Error('Ninguna zona publicó sus rutas');
  const missing = zones.filter((_, index) => results[index]?.status === 'rejected');
  return { zones: loaded, missing };
}

/** Servicio de cliente de las rutas (Model): estado remoto que solo cambia con cada publicación. */
export const routeModesQuery = queryOptions({
  queryKey: ['route-modes', 'zonas'] as const,
  queryFn: ({ signal }): Promise<RouteModesData> => loadRouteModes(signal),
  staleTime: Infinity,
  retry: 1,
});
