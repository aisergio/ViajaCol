'use client';

import { useQuery } from '@tanstack/react-query';
import type { ZoneName } from '@viajacol/contracts/zones';
import { type RouteModeRow, routeModesQuery } from '../model/routeModesQuery';

const KINDS = ['page', 'intercepted', 'handler'] as const;
export type ZonedRouteRow = RouteModeRow & { zone: ZoneName };
export type RouteKindGroup = { kind: (typeof KINDS)[number]; routes: ZonedRouteRow[] };

/**
 * ViewModel de la tabla de rutas (spec 011, US2; spec 014, US6): estado de la consulta, las rutas de
 * todas las zonas con su zona, agrupadas por tipo, y cuántas hay de cada modo (estado derivado). La vista
 * avisa cuándo la tabla está cerca de la pantalla: antes no se pide ni se dibuja nada (SC-001).
 */
export function useRouteModesViewModel({ enabled }: { enabled: boolean }) {
  const query = useQuery({ ...routeModesQuery, enabled });
  const zones = query.data?.zones ?? [];
  const routes: ZonedRouteRow[] = zones.flatMap((zone) =>
    zone.routes.map((route) => ({ ...route, zone: zone.zone })),
  );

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
    versions: zones.map(({ zone, version }) => ({ zone, version })),
    missing: query.data?.missing ?? [],
    groups,
    counts,
  } as const;
}
