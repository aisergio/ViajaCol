'use client';

import { useQuery } from '@tanstack/react-query';
import { type RouteModeRow, routeModesQuery } from '../model/routeModesQuery';

const KINDS = ['page', 'intercepted', 'handler'] as const;
export type RouteKindGroup = { kind: (typeof KINDS)[number]; routes: RouteModeRow[] };

/**
 * ViewModel de la tabla de rutas (spec 011, US2): estado de la consulta, rutas agrupadas por tipo y
 * cuántas hay de cada modo (estado derivado).
 */
export function useRouteModesViewModel() {
  const query = useQuery(routeModesQuery);
  const routes = query.data?.routes ?? [];

  const groups: RouteKindGroup[] = KINDS.map((kind) => ({
    kind,
    routes: routes.filter((route) => route.kind === kind),
  })).filter((group) => group.routes.length > 0);

  const counts = { static: 0, isr: 0, dynamic: 0 };
  for (const route of routes) counts[route.mode] += 1;

  return {
    status: query.isPending ? 'loading' : query.isError ? 'error' : 'ready',
    version: query.data?.version ?? null,
    groups,
    counts,
  } as const;
}
