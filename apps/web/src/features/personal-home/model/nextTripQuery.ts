import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import type { NextTripSummary } from '@/domain/trip';
import { BASE_PATH } from '@viajacol/shell/features/account/model/session';

/**
 * Servicio de cliente del próximo viaje (spec 010, contracts/api.md). Estado de servidor: la fuente de
 * verdad es la tabla de viajes; aquí vive una copia por pestaña, sin caché de CDN. La respuesta se
 * valida con Zod, como las ediciones (spec 005).
 */
const count = z.number().int().min(0);
const isoDate = z.iso.date();

export const nextTripSummarySchema = z.object({
  tripId: z.string().min(1).max(100),
  name: z.string().min(1).max(100),
  startDate: isoDate,
  endDate: isoDate,
  travelers: z.number().int().min(1),
  itemCount: count,
  kinds: z.object({
    sitio: count,
    fiesta: count,
    plato: count,
    experiencia: count,
    nota: count,
  }),
}) satisfies z.ZodType<NextTripSummary>;

export const nextTripResponseSchema = z.object({
  trip: nextTripSummarySchema.nullable(),
  more: count,
});

export type NextTripResult =
  { status: 'signed-in'; trip: NextTripSummary | null; more: number } | { status: 'anonymous' };

/** Un 401 no es un error: la sesión venció (el servidor ya borró la cookie indicadora). */
export async function fetchNextTrip(signal?: AbortSignal): Promise<NextTripResult> {
  const response = await fetch(`${BASE_PATH}/api/mi-viaje/proximo`, {
    credentials: 'same-origin',
    cache: 'no-store',
    signal,
  });
  if (response.status === 401) return { status: 'anonymous' };
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body = nextTripResponseSchema.parse(await response.json());
  return { status: 'signed-in', trip: body.trip, more: body.more };
}

export const nextTripQuery = queryOptions({
  queryKey: ['next-trip'] as const,
  queryFn: ({ signal }) => fetchNextTrip(signal),
  staleTime: 60_000,
  retry: 1,
});
