import { queryOptions } from '@tanstack/react-query';
import { type EditionsResponse, editionsResponseSchema } from '@viajacol/contracts/fiestas';
import { BASE_PATH } from '@viajacol/shell/features/account/model/session';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Servicio de cliente de las ediciones (Model; research D-04). Estado remoto: lo comparten el
 * calendario y la cuenta regresiva de la ficha bajo la misma clave, así que la ficha abierta desde
 * el calendario no vuelve a pedirlo. La respuesta se valida con el esquema del servidor.
 */
export const editionsQuery = queryOptions({
  queryKey: ['festival-editions'] as const,
  queryFn: async ({ signal }): Promise<EditionsResponse> => {
    const response = await fetch(`${BASE_PATH}/api/fiestas`, { signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return editionsResponseSchema.parse(await response.json());
  },
  staleTime: HOUR_MS,
  gcTime: 2 * HOUR_MS,
  retry: 1,
});
