import 'server-only';
import type { EditionsResponse } from '@viajacol/contracts/fiestas';
import type { FestivalEditionsRepository } from '@/server/application/festivals/ports';
import { listEditions } from '@/server/application/festivals/use-cases';
import { createDynamoFestivalEditionsRepository } from '@/server/infrastructure/dynamodb/festival-editions-repository';
import { seedFestivalEditionsRepository } from '@/server/infrastructure/seed/festival-editions-seed-repository';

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

/**
 * Ediciones para dibujar el calendario en el servidor (research D-11). Se lee la tabla en cada
 * regeneración de la página, como máximo una vez por hora, sin la caché en memoria. Si la tabla no
 * está (el build del CI) o no responde, se usa la semilla con la que se publicó el sitio.
 */
export async function loadCalendarEditions(): Promise<EditionsResponse> {
  try {
    return await listEditions(getFestivalEditionsRepository());
  } catch (error) {
    // Sin tabla configurada es lo esperado (build y CI); con tabla, es una falla que conviene ver.
    if (process.env.EVENTS_TABLE) {
      console.warn('[fiestas] el calendario usa la semilla', (error as Error | null)?.name);
    }
    return listEditions(seedFestivalEditionsRepository);
  }
}

/** Solo para pruebas. */
export function resetFestivalServices() {
  repository = undefined;
  cached = undefined;
}
