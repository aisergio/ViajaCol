import { z } from 'zod';

/**
 * Contrato `mi-viaje` v1 (spec 014, contracts/api-mi-viaje.md): la interfaz HTTP de la zona web que usa el
 * diálogo «Agregar a Mi viaje» desde cualquier zona. Los códigos de error son los mismos `TripActionError`
 * que devuelven las Server Actions de web, así que el ViewModel del diálogo no cambia de adaptador a
 * adaptador.
 */
export const TRIP_LIST_API = '/api/mi-viaje/viajes';
export const tripItemsApi = (tripId: string) =>
  `/api/mi-viaje/viajes/${encodeURIComponent(tripId)}/elementos`;

/** Tipos de elemento del catálogo que se agregan a un viaje (spec 007). */
export const CATALOG_KINDS = ['sitio', 'fiesta', 'plato', 'experiencia'] as const;
export type CatalogKind = (typeof CATALOG_KINDS)[number];

/** Categoría del catálogo de cada tipo de elemento, y al revés. */
export const KIND_TO_CATEGORY = {
  sitio: 'sitios',
  fiesta: 'fiestas',
  plato: 'platos',
  experiencia: 'experiencias',
} as const satisfies Record<CatalogKind, string>;
export type CatalogCategory = (typeof KIND_TO_CATEGORY)[CatalogKind];
export const CATEGORY_TO_KIND: Readonly<Record<CatalogCategory, CatalogKind>> = {
  sitios: 'sitio',
  fiestas: 'fiesta',
  platos: 'plato',
  experiencias: 'experiencia',
};

const isoDate = z.iso.date();
export const tripIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9-]+$/);
export const catalogSlugSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

/** Resumen de un viaje (data-model.md: TripSummary). */
export const tripSummarySchema = z.object({
  tripId: tripIdSchema,
  name: z.string().min(1).max(60),
  startDate: isoDate,
  endDate: isoDate,
  count: z.number().int().min(0),
});
export type TripSummary = z.infer<typeof tripSummarySchema>;

export const tripListResponseSchema = z.object({ trips: z.array(tripSummarySchema).max(100) });
export type TripListResponse = z.infer<typeof tripListResponseSchema>;

/** Cuerpo para agregar una ficha (data-model.md: AgregarElemento). */
export const addItemRequestSchema = z
  .object({
    locale: z.enum(['es', 'en']),
    kind: z.enum(CATALOG_KINDS),
    slug: catalogSlugSchema,
    day: z.number().int().min(0).max(29).nullable().optional(),
  })
  .strict();
export type AddItemRequest = z.infer<typeof addItemRequestSchema>;
export const ADD_ITEM_MAX_BYTES = 1024;

/** Errores v1 con su código HTTP. `origen` es propio de la interfaz HTTP (no existe en las acciones). */
export const TRIP_API_ERROR_STATUS = {
  invalido: 400,
  'sin-sesion': 401,
  origen: 403,
  'no-encontrado': 404,
  duplicado: 409,
  limite: 409,
  conflicto: 409,
  'no-disponible': 503,
} as const;
export type TripApiError = keyof typeof TRIP_API_ERROR_STATUS;
export const TRIP_API_ERRORS = Object.keys(TRIP_API_ERROR_STATUS) as [
  TripApiError,
  ...TripApiError[],
];
export const tripApiErrorSchema = z.object({ error: z.enum(TRIP_API_ERRORS) });

/** Errores que ve el ViewModel del diálogo, vengan de una Server Action o de la interfaz HTTP. */
export type TripActionError = Exclude<TripApiError, 'origen'>;

const DAY_MS = 86_400_000;

/** Fecha (`AAAA-MM-DD`) del día `day` (desde 0) de un viaje que empieza en `startDate`. */
export function tripDayDate(startDate: string, day: number): string {
  return new Date(Date.parse(`${startDate}T00:00:00Z`) + day * DAY_MS).toISOString().slice(0, 10);
}
