'use client';

import { METRIC_NAMES, type MetricName, type Rating } from '../../../domain/web-vitals';
import { type MeasuredNavigation, useVitalsStore } from '../model/vitalsStore';

/** Tipos de navegación de web-vitals → claves de los mensajes (sin guiones). */
export type NavigationKey =
  'navigate' | 'reload' | 'backForward' | 'bfcache' | 'prerender' | 'restore' | 'soft' | 'other';

const NAVIGATION_KEYS: Record<string, NavigationKey> = {
  navigate: 'navigate',
  reload: 'reload',
  'back-forward': 'backForward',
  'back-forward-cache': 'bfcache',
  prerender: 'prerender',
  restore: 'restore',
  'soft-navigation': 'soft',
};

export function navigationTypeKey(type: string): NavigationKey {
  return NAVIGATION_KEYS[type] ?? 'other';
}

export type LiveMetric =
  | { name: MetricName; status: 'measured'; value: number; rating: Rating }
  | { name: MetricName; status: 'pending' };

/**
 * ViewModel del panel (spec 011, FR-007): la navegación más reciente con sus cinco métricas, medidas o
 * pendientes, y las anteriores de la pestaña. Todo es estado derivado del store compartido.
 */
export function useLiveVitalsViewModel() {
  const navigations = useVitalsStore((state) => state.navigations);
  const latest = navigations.at(-1);

  const metrics: LiveMetric[] = METRIC_NAMES.map((name) => {
    const measured = latest?.metrics[name];
    return measured
      ? { name, status: 'measured', value: measured.value, rating: measured.rating }
      : { name, status: 'pending' };
  });

  return {
    current: latest ? { path: latest.path, typeKey: navigationTypeKey(latest.type) } : null,
    metrics,
    previous: navigations.slice(0, -1).reverse() as MeasuredNavigation[],
  };
}
