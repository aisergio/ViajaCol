import 'server-only';
import {
  NAVIGATION_TYPES,
  RUM_MAX_BYTES,
  type RumBeacon,
  type RumNavigation,
  rumBeaconSchema,
} from '@viajacol/contracts/rum';
import { METRIC_NAMES, rateMetric, roundMetric } from '../../domain/web-vitals';

/**
 * RUM del servidor (spec 011, research D-01, D-02 y D-05): valida el envío, convierte cada página en la
 * plantilla de ruta del build y escribe una línea EMF por navegación. CloudWatch Logs extrae de esa
 * línea las métricas del namespace `ViajaCol/RUM`; el resto de los campos queda para Logs Insights.
 */
export { NAVIGATION_TYPES, RUM_MAX_BYTES };
export const RUM_NAMESPACE = 'ViajaCol/RUM';
/** Zona por defecto de la línea EMF (la de las pestañas abiertas antes de la spec 014). */
export const RUM_ZONE = 'web';

/** El envío del navegador es el contrato `rum` v1 (spec 014, contracts/rum.md). */
export const rumPayloadSchema = rumBeaconSchema;
export type RumPayload = RumBeacon;
export type { RumNavigation };
export type RouteMatch = { route: string; locale: 'es' | 'en' };

type CompiledTemplate = { template: string; pattern: RegExp; score: number };
const compiled = new WeakMap<readonly string[], CompiledTemplate[]>();

function compile(templates: readonly string[]): CompiledTemplate[] {
  const cached = compiled.get(templates);
  if (cached) return cached;
  const result = templates
    .filter((template) => template === '/[locale]' || template.startsWith('/[locale]/'))
    .map((template) => {
      const segments = template.split('/').slice(2);
      let score = 0;
      const source = segments
        .map((segment) => {
          if (/^\[\[?\.\.\./.test(segment)) {
            score -= 1000;
            return '(?:/.+)?';
          }
          if (segment.startsWith('[')) return '/[^/]+';
          score += 1;
          return `/${segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`;
        })
        .join('');
      return { template, pattern: new RegExp(`^${source}/?$`), score };
    })
    .sort((a, b) => b.score - a.score);
  compiled.set(templates, result);
  return result;
}

/**
 * Página → plantilla del build. Español va sin prefijo y el inglés bajo `/en`; la plantilla nunca lleva
 * los identificadores de la ruta (viajes, enlaces compartidos).
 */
export function routeTemplate(pathname: string, templates: readonly string[]): RouteMatch {
  const english = pathname === '/en' || pathname.startsWith('/en/');
  const locale = english ? 'en' : 'es';
  const rest = english ? pathname.slice(3) : pathname;
  const path = rest === '/' ? '' : rest;
  const match = compile(templates).find((entry) => entry.pattern.test(path));
  return { route: match?.template ?? 'other', locale };
}

/** Una línea JSON en formato EMF (una sola línea: cada línea del registro es un evento). */
export function toEmfLine(
  nav: RumNavigation,
  match: RouteMatch,
  timestamp: number,
  zone: string = RUM_ZONE,
): string {
  const present = METRIC_NAMES.filter((name) => nav.metrics[name] !== undefined);
  const values: Record<string, number | string> = {};
  for (const name of present) {
    const value = roundMetric(name, nav.metrics[name] as number);
    values[name] = value;
    values[`rating_${name}`] = rateMetric(name, value);
  }
  return JSON.stringify({
    _aws: {
      Timestamp: timestamp,
      CloudWatchMetrics: [
        {
          Namespace: RUM_NAMESPACE,
          Dimensions: [['Zone']],
          Metrics: present.map((name) => ({
            Name: name,
            Unit: name === 'CLS' ? 'None' : 'Milliseconds',
          })),
        },
      ],
    },
    Zone: zone,
    ...values,
    route: match.route,
    locale: match.locale,
    navigation: nav.type,
    event: 'rum',
  });
}
