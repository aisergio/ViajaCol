import 'server-only';
import type { EditionsResponse } from '@/domain/festival-edition';
import type { FestivalEditionsRepository } from '@/server/application/festivals/ports';
import { listEditions } from '@/server/application/festivals/use-cases';
import { createDynamoFestivalEditionsRepository } from '@/server/infrastructure/dynamodb/festival-editions-repository';

/**
 * Servicios de las fiestas (spec 005). `EVENTS_TABLE` se lee aquí y no en la configuración de la
 * cuenta: si faltara, solo fallan la API de fiestas y las sugerencias del viaje, nunca el inicio de
 * sesión (plan, Constraints).
 */
let repository: FestivalEditionsRepository | undefined;

export function getFestivalEditionsRepository(): FestivalEditionsRepository {
  const table = process.env.EVENTS_TABLE;
  if (!table) throw new Error('EVENTS_TABLE no está configurada');
  repository ??= createDynamoFestivalEditionsRepository(
    table,
    process.env.AWS_REGION ?? 'us-east-2',
  );
  return repository;
}

const TTL_MS = 60 * 60 * 1000;
let cached: { at: number; value: EditionsResponse } | undefined;

/**
 * Ediciones para el servidor (fiestas del viaje, research D-09), guardadas una hora en memoria como
 * el clima. Devuelve `null` si la tabla no responde: quien llama vuelve a comparar por mes.
 */
export async function loadEditions(now = Date.now()): Promise<EditionsResponse | null> {
  if (cached && now - cached.at < TTL_MS) return cached.value;
  try {
    const value = await listEditions(getFestivalEditionsRepository());
    cached = { at: now, value };
    return value;
  } catch (error) {
    console.warn('[fiestas] sin ediciones para el viaje', (error as Error | null)?.name);
    return null;
  }
}

/** Solo para pruebas. */
export function resetFestivalServices() {
  repository = undefined;
  cached = undefined;
}
