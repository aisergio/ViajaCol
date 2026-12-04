import { queryOptions } from '@tanstack/react-query';
import { type EditionsResponse, FIESTAS_API, fetchEditions } from '@viajacol/contracts/fiestas';
import { BASE_PATH } from '@viajacol/contracts/zones';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Cliente del contrato `fiestas` v1 en la zona web (spec 014): la portada personalizada y el recomendador
 * piden las ediciones a la API pública de la zona eventos, en el mismo origen. Cada zona consumidora tiene
 * su propio cliente; el contrato es lo único compartido.
 */
export const editionsQuery = queryOptions({
  queryKey: ['festival-editions'] as const,
  queryFn: ({ signal }): Promise<EditionsResponse> =>
    fetchEditions(`${BASE_PATH}${FIESTAS_API}`, { signal }),
  staleTime: HOUR_MS,
  gcTime: 2 * HOUR_MS,
  retry: 1,
});
