import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import {
  isMetricName,
  type MetricName,
  type Rating,
  rateMetric,
  roundMetric,
} from '../../../domain/web-vitals';
import { BASE_PATH } from '../../account/model/session';

/**
 * Métricas de la visita (spec 011, modelo de estado): estado global compartido. Lo llena el reporter del
 * layout en todas las páginas y lo lee el panel de «Cómo está hecho». Vive solo en memoria: cada
 * pestaña mide lo suyo. En desarrollo se ve en Redux DevTools.
 */
export type ReportedMetric = {
  name: string;
  value: number;
  id: string;
  navigationType?: string;
  navigationId?: string | number;
  navigationURL?: string;
};
export type NavigationRef = { key: string; path: string; type: string };
export type MeasuredNavigation = NavigationRef & {
  metrics: Partial<Record<MetricName, { value: number; rating: Rating }>>;
};

export const MAX_NAVIGATIONS = 10;

/** Página sin `basePath`, consulta, fragmento ni barra final. */
export function pagePath(url: string): string {
  let pathname = new URL(url, 'http://localhost').pathname;
  if (pathname === BASE_PATH) return '/';
  if (pathname.startsWith(`${BASE_PATH}/`)) pathname = pathname.slice(BASE_PATH.length);
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
}

/** web-vitals marca cada navegación (también las suaves) con un id; sin él, basta tipo y página. */
export function navigationOf(metric: ReportedMetric, documentUrl: string): NavigationRef {
  const path = pagePath(metric.navigationURL ?? documentUrl);
  const type = metric.navigationType ?? 'navigate';
  const key = metric.navigationId === undefined ? `${type}:${path}` : String(metric.navigationId);
  return { key, path, type };
}

interface VitalsState {
  navigations: MeasuredNavigation[];
  record: (metric: ReportedMetric, nav: NavigationRef) => void;
  reset: () => void;
}

export const useVitalsStore = create<VitalsState>()(
  devtools(
    (set) => ({
      navigations: [],
      record: (metric, nav) => {
        if (!isMetricName(metric.name)) return;
        const name = metric.name;
        const value = roundMetric(name, metric.value);
        set(
          (state) => {
            const entry = { value, rating: rateMetric(name, value) };
            const existing = state.navigations.find((item) => item.key === nav.key);
            if (existing)
              return {
                navigations: state.navigations.map((item) =>
                  item === existing
                    ? { ...item, metrics: { ...item.metrics, [name]: entry } }
                    : item,
                ),
              };
            const added: MeasuredNavigation = { ...nav, metrics: { [name]: entry } };
            return { navigations: [...state.navigations, added].slice(-MAX_NAVIGATIONS) };
          },
          false,
          `vitals/${name}`,
        );
      },
      reset: () => set({ navigations: [] }, false, 'vitals/reset'),
    }),
    { name: 'Web Vitals', enabled: process.env.NODE_ENV !== 'production' },
  ),
);
