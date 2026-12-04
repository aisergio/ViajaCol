/**
 * Cubeta de fichas por instancia (spec 011, research D-05): acota cuántas navegaciones registra cada
 * instancia de la función por minuto, y con eso el costo del peor caso. Vive en memoria: cada instancia
 * tiene la suya y la cuenta tiene un máximo de 10 instancias.
 */
export function createTokenBucket(capacity: number, refillPerMs: number, now = () => Date.now()) {
  let tokens = capacity;
  let last = now();

  return {
    take(count = 1): boolean {
      const current = now();
      tokens = Math.min(capacity, tokens + (current - last) * refillPerMs);
      last = current;
      if (tokens < count) return false;
      tokens -= count;
      return true;
    },
  };
}

/** 30 navegaciones por minuto en cada instancia (research D-05). */
export const RUM_PER_MINUTE = 30;
let rumBucket = createTokenBucket(RUM_PER_MINUTE, RUM_PER_MINUTE / 60_000);

export function takeRumQuota(count: number): boolean {
  return rumBucket.take(count);
}

/** Solo para las pruebas: cada prueba empieza con la cubeta llena. */
export function resetRumQuota(): void {
  rumBucket = createTokenBucket(RUM_PER_MINUTE, RUM_PER_MINUTE / 60_000);
}
