import type { AddToTripDialogActions } from '@viajacol/catalog/features/add-to-trip/viewmodel/useAddToTripDialogViewModel';
import {
  TRIP_LIST_API,
  type TripActionError,
  tripApiErrorSchema,
  tripItemsApi,
  tripListResponseSchema,
} from '@viajacol/contracts/mi-viaje';
import { BASE_PATH } from '@viajacol/contracts/zones';

/** Código de error del contrato; lo inesperado (incluido `origen`) es `no-disponible`. */
async function errorOf(response: Response): Promise<TripActionError> {
  if (response.status === 401) return 'sin-sesion';
  try {
    const parsed = tripApiErrorSchema.safeParse(await response.json());
    if (parsed.success && parsed.data.error !== 'origen') return parsed.data.error;
  } catch {
    // Cuerpo vacío o que no es JSON.
  }
  return 'no-disponible';
}

/**
 * Adaptador HTTP del puerto «Agregar a Mi viaje» (spec 014 D-08). Es una copia propia de la zona guías
 * (spec 015 D-07): cada zona consumidora es dueña de su adaptador y prueba el contrato por su cuenta. La
 * zona no puede llamar las Server Actions de web (pertenecen a otro build), así que usa la interfaz HTTP
 * de web, contrato `mi-viaje` v1. La cookie de sesión viaja sola: mismo origen y `Path=/ViajaCol`. Devuelve los mismos
 * códigos que las Server Actions, así el ViewModel del diálogo y sus pruebas no cambian.
 */
export function createHttpTripActions(
  basePath = BASE_PATH,
  fetchImpl: typeof fetch = (...args) => fetch(...args),
): AddToTripDialogActions {
  return {
    async list() {
      try {
        const response = await fetchImpl(`${basePath}${TRIP_LIST_API}`, {
          credentials: 'same-origin',
          headers: { accept: 'application/json' },
        });
        if (!response.ok) return { ok: false, error: await errorOf(response) };
        const parsed = tripListResponseSchema.safeParse(await response.json());
        return parsed.success
          ? { ok: true, trips: parsed.data.trips }
          : { ok: false, error: 'no-disponible' };
      } catch {
        return { ok: false, error: 'no-disponible' };
      }
    },
    async add(language, tripId, kind, slug, day) {
      try {
        const body = { locale: language === 'en' ? 'en' : 'es', kind, slug };
        const response = await fetchImpl(`${basePath}${tripItemsApi(tripId)}`, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(day === undefined ? body : { ...body, day }),
        });
        if (response.status === 201) return { ok: true };
        return { ok: false, error: await errorOf(response) };
      } catch {
        return { ok: false, error: 'no-disponible' };
      }
    },
  };
}
