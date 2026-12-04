import { z } from 'zod';
import { ZONE_NAMES } from './zones';

/**
 * Contrato `rum` v1 (spec 011 y spec 014, contracts/rum.md): el envío de métricas que cada página manda a
 * la ruta RUM de su zona. `zone` es nuevo y opcional (cambio compatible): si llega, la ruta que recibe
 * comprueba que sea la suya.
 */
export const METRIC_NAMES = ['LCP', 'INP', 'CLS', 'FCP', 'TTFB'] as const;
export type MetricName = (typeof METRIC_NAMES)[number];

/** Valores posibles: lo que pase de aquí no es una medición real y la ruta RUM lo rechaza. */
export const MAX_VALUES: Readonly<Record<MetricName, number>> = {
  LCP: 120_000,
  INP: 120_000,
  CLS: 50,
  FCP: 120_000,
  TTFB: 120_000,
};

export const NAVIGATION_TYPES = [
  'navigate',
  'reload',
  'back-forward',
  'back-forward-cache',
  'prerender',
  'restore',
  'soft-navigation',
] as const;

export const RUM_MAX_BYTES = 4096;
export const RUM_MAX_NAVIGATIONS = 10;

const metricValue = (name: MetricName) => z.number().min(0).max(MAX_VALUES[name]);

const metricsSchema = z
  .object(
    Object.fromEntries(METRIC_NAMES.map((name) => [name, metricValue(name).optional()])) as {
      [K in MetricName]: z.ZodOptional<z.ZodNumber>;
    },
  )
  .strict()
  .refine((metrics) => Object.values(metrics).some((value) => value !== undefined));

export const rumBeaconSchema = z
  .object({
    v: z.literal(1),
    zone: z.enum(ZONE_NAMES).optional(),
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
      .max(RUM_MAX_NAVIGATIONS),
  })
  .strict();

export type RumBeacon = z.infer<typeof rumBeaconSchema>;
export type RumNavigation = RumBeacon['navs'][number];
