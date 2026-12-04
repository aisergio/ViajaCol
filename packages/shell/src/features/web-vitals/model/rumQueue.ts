import { isMetricName, type MetricName, roundMetric } from '../../../domain/web-vitals';
import { rumEndpoint, type ZoneName } from '@viajacol/contracts/zones';
import { currentZone } from '../../../components/zone';
import type { NavigationRef, ReportedMetric } from './vitalsStore';

/**
 * Cola del RUM (spec 011, research D-04 y D-06): junta las métricas por navegación y se envía en un solo
 * beacon cuando la pestaña se oculta. Cada métrica sale una sola vez por su `id`.
 *
 * RUM distribuido (spec 014, contracts/rum.md): el envío va a la ruta RUM de la zona de la página y dice
 * su zona. Next.js reemplaza la zona en el build, así que la ruta es una constante en el navegador.
 */
export const RUM_ENDPOINT = rumEndpoint(currentZone());
/** Fracción de las cargas que reporta (100 %: el tráfico es bajo y el costo es por GB). */
export const RUM_SAMPLE_RATE = 1;
const MAX_NAVIGATIONS_PER_SEND = 10;

export type RumNavigation = {
  path: string;
  type: string;
  metrics: Partial<Record<MetricName, number>>;
};
export type RumPayload = { v: 1; zone: ZoneName; navs: RumNavigation[] };

export function createRumQueue() {
  const sent = new Set<string>();
  let pendingIds = new Set<string>();
  let pending = new Map<string, RumNavigation>();

  return {
    add(metric: ReportedMetric, nav: NavigationRef): void {
      if (!isMetricName(metric.name) || sent.has(metric.id)) return;
      const entry = pending.get(nav.key) ?? { path: nav.path, type: nav.type, metrics: {} };
      entry.metrics[metric.name] = roundMetric(metric.name, metric.value);
      pending.set(nav.key, entry);
      pendingIds.add(metric.id);
    },
    take(): RumPayload | null {
      if (pending.size === 0) return null;
      const navs = [...pending.values()].slice(-MAX_NAVIGATIONS_PER_SEND);
      for (const id of pendingIds) sent.add(id);
      pending = new Map();
      pendingIds = new Set();
      return { v: 1, zone: currentZone(), navs };
    },
  };
}
export type RumQueue = ReturnType<typeof createRumQueue>;

type PrivacyNavigator = {
  doNotTrack?: string | null;
  globalPrivacyControl?: boolean;
  webdriver?: boolean;
};

/**
 * Sin envío si el navegador pide no ser rastreado (FR-008) o si es automatizado (`navigator.webdriver`:
 * Playwright, Lighthouse, bots que se declaran), para no mezclar sus mediciones con las de las personas.
 * Si no, la tasa de muestreo decide.
 */
export function shouldReport(
  nav: PrivacyNavigator,
  random: () => number = Math.random,
  rate: number = RUM_SAMPLE_RATE,
): boolean {
  if (nav.doNotTrack === '1' || nav.globalPrivacyControl === true || nav.webdriver === true)
    return false;
  return random() < rate;
}

type BeaconNavigator = { sendBeacon?: (url: string, data?: BodyInit | null) => boolean };

/** El cuerpo va como texto plano, un tipo seguro para CORS: el beacon no necesita verificación previa. */
export function sendRum(
  payload: RumPayload,
  nav: BeaconNavigator = navigator,
  fetchImpl: typeof fetch = fetch,
): void {
  const body = JSON.stringify(payload);
  if (typeof nav.sendBeacon === 'function' && nav.sendBeacon(RUM_ENDPOINT, body)) return;
  void fetchImpl(RUM_ENDPOINT, {
    method: 'POST',
    body,
    keepalive: true,
    headers: { 'content-type': 'text/plain;charset=UTF-8' },
  }).catch(() => undefined);
}
