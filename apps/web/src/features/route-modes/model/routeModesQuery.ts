import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { BASE_PATH } from '@viajacol/shell/features/account/model/session';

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
  routes: z.array(routeModeSchema),
});
export type RouteModeRow = z.infer<typeof routeModeSchema>;
export type RouteModesData = z.infer<typeof routeModesResponseSchema>;

/**
 * Servicio de cliente de las rutas del build (Model; spec 011, research D-03): estado remoto que solo
 * cambia con cada publicación.
 */
export const routeModesQuery = queryOptions({
  queryKey: ['route-modes'] as const,
  queryFn: async ({ signal }): Promise<RouteModesData> => {
    const response = await fetch(`${BASE_PATH}/api/rutas`, { signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return routeModesResponseSchema.parse(await response.json());
  },
  staleTime: Infinity,
  retry: 1,
});
