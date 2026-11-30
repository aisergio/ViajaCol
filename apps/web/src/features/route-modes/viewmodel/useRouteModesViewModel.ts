'use client';

import { useQuery } from '@tanstack/react-query';
import { type RouteModeRow, routeModesQuery } from '../model/routeModesQuery';

const KINDS = ['page', 'intercepted', 'handler'] as const;
export type RouteKindGroup = { kind: (typeof KINDS)[number]; routes: RouteModeRow[] };

/**
 * ViewModel de la tabla de rutas (spec 011, US2): estado de la consulta, rutas agrupadas por tipo y
 * cuántas hay de cada modo (estado derivado). La vista avisa cuándo la tabla está cerca de la pantalla:
 * antes no se pide ni se dibuja nada, así la carga de la página no paga las ~45 filas (SC-001).
 */
export function useRouteModesViewModel({ enabled }: { enabled: boolean }) {
  const query = useQuery({ ...routeModesQuery, enabled });
  const routes = query.data?.routes ?? [];

  const groups: RouteKindGroup[] = KINDS.map((kind) => ({
    kind,
    routes: routes.filter((route) => route.kind === kind),
  })).filter((group) => group.routes.length > 0);

  const counts = { static: 0, isr: 0, dynamic: 0 };
  for (const route of routes) counts[route.mode] += 1;

  return {
    status:
      !query.data && !enabled
        ? 'idle'
        : query.isPending
          ? 'loading'
          : query.isError
            ? 'error'
            : 'ready',
    version: query.data?.version ?? null,
    groups,
    counts,
  } as const;
}
