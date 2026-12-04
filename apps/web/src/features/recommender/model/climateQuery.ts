import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { BASE_PATH } from '@viajacol/shell/features/account/model/session';

const HOUR_MS = 60 * 60 * 1000;

export const placeClimateSchema = z.object({
  key: z.string(),
  max: z.number(),
  min: z.number(),
  rain: z.number().nullable(),
  rainyDays: z.number().nullable(),
});
export const climateResponseSchema = z.object({
  mode: z.enum(['forecast', 'typical']),
  from: z.string(),
  to: z.string(),
  places: z.array(placeClimateSchema),
  source: z.string(),
});
export type PlaceClimate = z.infer<typeof placeClimateSchema>;
export type ClimateData = z.infer<typeof climateResponseSchema>;

/**
 * Servicio de cliente del clima (Model; spec 009, research D-02): estado remoto por fecha de inicio y
 * días. La ruta responde 503 si Open-Meteo falla; la consulta reintenta una vez y el asistente sigue
 * sin clima (FR-011).
 */
export const climateQuery = (start: string, days: number) =>
  queryOptions({
    queryKey: ['recommender-climate', start, days] as const,
    queryFn: async ({ signal }): Promise<ClimateData> => {
      const response = await fetch(`${BASE_PATH}/api/clima/${start}/${days}`, { signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return climateResponseSchema.parse(await response.json());
    },
    staleTime: HOUR_MS,
    gcTime: 2 * HOUR_MS,
    retry: 1,
  });
