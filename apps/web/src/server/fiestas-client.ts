import 'server-only';
import { type EditionsResponse, fetchEditions } from '@viajacol/contracts/fiestas';

const TTL_MS = 60 * 60 * 1000;
const TIMEOUT_MS = 3000;
let cached: { at: number; value: EditionsResponse } | undefined;

/**
 * Ediciones de las fiestas para el servidor de la zona web (spec 014, research D-09). La zona eventos es la
 * dueña de esos datos: web los pide al contrato público `fiestas` v1 (`FIESTAS_API_URL`), como cualquier
 * otro cliente, y los guarda una hora en memoria. CloudFront también guarda la API una hora, así que casi
 * nunca llega a la función de eventos. Si la API no responde a tiempo o la respuesta no cumple el contrato,
 * devuelve `null` y quien llama compara por mes, como antes (spec 007, research D-09).
 */
export async function loadEditions(
  now = Date.now(),
  timeoutMs = TIMEOUT_MS,
): Promise<EditionsResponse | null> {
  if (cached && now - cached.at < TTL_MS) return cached.value;
  const url = process.env.FIESTAS_API_URL;
  if (!url) return null;
  try {
    const value = await fetchEditions(url, { signal: AbortSignal.timeout(timeoutMs) });
    cached = { at: now, value };
    return value;
  } catch (error) {
    console.warn('[fiestas] sin ediciones para el viaje', (error as Error | null)?.name);
    return null;
  }
}

/** Solo para pruebas. */
export function resetFiestasClient() {
  cached = undefined;
}
