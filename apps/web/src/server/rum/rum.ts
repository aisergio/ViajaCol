import 'server-only';
import { z } from 'zod';
import {
  MAX_VALUES,
  METRIC_NAMES,
  type MetricName,
  rateMetric,
  roundMetric,
} from '@/domain/web-vitals';

/**
 * RUM del servidor (spec 011, research D-01, D-02 y D-05): valida el envío, convierte cada página en la
 * plantilla de ruta del build y escribe una línea EMF por navegación. CloudWatch Logs extrae de esa
 * línea las métricas del namespace `ViajaCol/RUM`; el resto de los campos queda para Logs Insights.
 */
export const RUM_MAX_BYTES = 4096;
export const RUM_NAMESPACE = 'ViajaCol/RUM';
export const RUM_ZONE = 'web';
const MAX_NAVIGATIONS = 10;

export const NAVIGATION_TYPES = [
  'navigate',
  'reload',
  'back-forward',
  'back-forward-cache',
  'prerender',
  'restore',
  'soft-navigation',
] as const;

const metricValue = (name: MetricName) => z.number().min(0).max(MAX_VALUES[name]);

const metricsSchema = z
  .object(
    Object.fromEntries(METRIC_NAMES.map((name) => [name, metricValue(name).optional()])) as {
      [K in MetricName]: z.ZodOptional<z.ZodNumber>;
    },
  )
  .strict()
  .refine((metrics) => Object.values(metrics).some((value) => value !== undefined));

export const rumPayloadSchema = z
  .object({
    v: z.literal(1),
    navs: z
      .array(
        z
          .object({
            // Solo la ruta: sin consulta ni fragmento, que podrían llevar datos de quien navega.
            path: z
              .string()
              .max(200)
              .regex(/^\/[^\s?#]*$/),
            type: z.enum(NAVIGATION_TYPES),
            metrics: metricsSchema,
          })
          .strict(),
      )
      .min(1)
      .max(MAX_NAVIGATIONS),
  })
  .strict();

export type RumPayload = z.infer<typeof rumPayloadSchema>;
export type RumNavigation = RumPayload['navs'][number];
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
export function toEmfLine(nav: RumNavigation, match: RouteMatch, timestamp: number): string {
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
    Zone: RUM_ZONE,
    ...values,
    route: match.route,
    locale: match.locale,
    navigation: nav.type,
    event: 'rum',
  });
}
