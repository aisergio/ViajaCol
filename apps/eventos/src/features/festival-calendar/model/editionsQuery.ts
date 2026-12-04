import { queryOptions } from '@tanstack/react-query';
import { type EditionsResponse, FIESTAS_API, fetchEditions } from '@viajacol/contracts/fiestas';
import { BASE_PATH } from '@viajacol/contracts/zones';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Servicio de cliente de las ediciones (Model; spec 005, research D-04). Estado remoto: lo comparten el
 * calendario y la cuenta regresiva de la ficha bajo la misma clave, así que la ficha abierta desde el
 * calendario no vuelve a pedirlo. La respuesta se valida con el contrato `fiestas` v1 (spec 014).
 */
export const editionsQuery = queryOptions({
  queryKey: ['festival-editions'] as const,
  queryFn: ({ signal }): Promise<EditionsResponse> =>
    fetchEditions(`${BASE_PATH}${FIESTAS_API}`, { signal }),
  staleTime: HOUR_MS,
  gcTime: 2 * HOUR_MS,
  retry: 1,
});
