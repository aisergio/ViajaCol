'use client';

import { useSyncExternalStore } from 'react';

/**
 * La hora actual como un almacén externo (estado local; research D-07): un solo intervalo de un
 * minuto para todas las islas que la usan. En el servidor y al hidratar es `null`: el HTML se genera
 * sin conocer la hora de quien lo abre, así que lo que depende de «ahora» se dibuja después, sin
 * diferencias de hidratación.
 */
const TICK_MS = 60_000;
const listeners = new Set<() => void>();
let current: number | null = null;
let timer: number | undefined;

function tick() {
  current = Date.now();
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    current = Date.now();
    timer = window.setInterval(tick, TICK_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.clearInterval(timer);
      timer = undefined;
    }
  };
}

export function useNow(): number | null {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
}
