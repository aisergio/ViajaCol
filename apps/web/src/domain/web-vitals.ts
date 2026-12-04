/**
 * Core Web Vitals y métricas de carga (spec 011, data-model): nombres, umbrales de web.dev y
 * calificación. Lo comparten el panel del navegador y `/api/rum`, así que el servidor califica con las
 * mismas reglas y no confía en la calificación que manda el cliente.
 */
import { MAX_VALUES, METRIC_NAMES, type MetricName } from '@viajacol/contracts/rum';

export { MAX_VALUES, METRIC_NAMES, type MetricName };
export type Rating = 'good' | 'needs-improvement' | 'poor';

/** [bueno hasta, mejorable hasta]: por encima del segundo valor la métrica es mala. */
export const THRESHOLDS: Readonly<Record<MetricName, readonly [number, number]>> = {
  LCP: [2500, 4000],
  INP: [200, 500],
  CLS: [0.1, 0.25],
  FCP: [1800, 3000],
  TTFB: [800, 1800],
};


export function isMetricName(name: string): name is MetricName {
  return (METRIC_NAMES as readonly string[]).includes(name);
}

export function rateMetric(name: MetricName, value: number): Rating {
  const [good, poor] = THRESHOLDS[name];
  if (value <= good) return 'good';
  return value <= poor ? 'needs-improvement' : 'poor';
}

/** Milisegundos enteros; CLS con cuatro decimales (es una fracción del viewport). */
export function roundMetric(name: MetricName, value: number): number {
  return name === 'CLS' ? Math.round(value * 10_000) / 10_000 : Math.round(value);
}

export function formatMetric(name: MetricName, value: number, locale: string): string {
  if (name === 'CLS') {
    return new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }).format(value);
  }
  if (value >= 1000) {
    const seconds = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(
      value / 1000,
    );
    return `${seconds} s`;
  }
  return `${Math.round(value)} ms`;
}
