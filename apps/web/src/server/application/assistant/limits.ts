import type { AssistantLimitScope } from '@viajacol/contracts/asistente';

/**
 * Límites del asistente (spec 012, FR-017 y FR-018; research D-06). Las reglas viven aquí y los contadores
 * detrás de un puerto: en Lambda, una tabla DynamoDB con contadores atómicos; en las pruebas, memoria.
 */
export interface CounterStore {
  /** Suma 1 si el contador está por debajo de `max` y devuelve si pudo. `expiresAt` en segundos (TTL). */
  increment(key: string, max: number, expiresAt: number): Promise<boolean>;
}

export interface Limits {
  perMinute: number;
  perDay: number;
  sitePerDay: number;
}

export type LimitResult =
  { ok: true } | { ok: false; scope: AssistantLimitScope; retryAfter: number };

interface Window {
  key: string;
  expiresAt: number;
  retryAfter: number;
}

const pad = (value: number, size = 2) => String(value).padStart(size, '0');

/** Claves de los tres contadores (data-model.md: LimitCounter.pk y LimitCounter.expiresAt), en UTC. */
export function limitKeys(
  visitor: string,
  now: Date,
): { minute: Window; day: Window; site: Window } {
  const day = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}`;
  const minute = `${day}${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}`;
  const nowSeconds = Math.floor(now.getTime() / 1000);
  const minuteEnd = Math.floor(now.getTime() / 60_000) * 60 + 60;
  const dayEnd = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1) / 1000;
  const dayWindow = { expiresAt: dayEnd + 2 * 86400, retryAfter: Math.max(1, dayEnd - nowSeconds) };
  return {
    minute: {
      key: `v#${visitor}#m#${minute}`,
      expiresAt: minuteEnd + 120,
      retryAfter: Math.max(1, minuteEnd - nowSeconds),
    },
    day: { key: `v#${visitor}#d#${day}`, ...dayWindow },
    site: { key: `site#d#${day}`, ...dayWindow },
  };
}

/**
 * Cuenta un mensaje del visitante. El orden (minuto, día, sitio) evita gastar el tope del sitio con mensajes
 * que el visitante no podía mandar.
 */
export async function checkLimits(
  store: CounterStore,
  visitor: string,
  limits: Limits,
  now: Date = new Date(),
): Promise<LimitResult> {
  const keys = limitKeys(visitor, now);
  const steps: [AssistantLimitScope, Window, number][] = [
    ['minuto', keys.minute, limits.perMinute],
    ['dia', keys.day, limits.perDay],
    ['sitio', keys.site, limits.sitePerDay],
  ];
  for (const [scope, window, max] of steps) {
    if (!(await store.increment(window.key, max, window.expiresAt)))
      return { ok: false, scope, retryAfter: window.retryAfter };
  }
  return { ok: true };
}
