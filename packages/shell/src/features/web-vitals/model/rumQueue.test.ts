import { describe, expect, it, vi } from 'vitest';
import { createRumQueue, RUM_ENDPOINT, sendRum, shouldReport } from './rumQueue';

const home = { key: 'n1', path: '/', type: 'navigate' };
const dishes = { key: 'n2', path: '/platos', type: 'soft-navigation' };

describe('createRumQueue', () => {
  it('agrupa por navegación y vacía la cola al tomarla', () => {
    const queue = createRumQueue();
    queue.add({ name: 'TTFB', value: 120.4, id: 'a' }, home);
    queue.add({ name: 'CLS', value: 0.012345, id: 'b' }, home);
    queue.add({ name: 'LCP', value: 900, id: 'c' }, dishes);
    expect(queue.take()).toEqual({
      v: 1,
      zone: 'web',
      navs: [
        { path: '/', type: 'navigate', metrics: { TTFB: 120, CLS: 0.0123 } },
        { path: '/platos', type: 'soft-navigation', metrics: { LCP: 900 } },
      ],
    });
    expect(queue.take()).toBeNull();
  });

  it('envía cada métrica una sola vez, aunque web-vitals la reporte de nuevo', () => {
    const queue = createRumQueue();
    queue.add({ name: 'CLS', value: 0.01, id: 'cls-1' }, home);
    queue.add({ name: 'CLS', value: 0.02, id: 'cls-1' }, home);
    expect(queue.take()?.navs[0]?.metrics).toEqual({ CLS: 0.02 });
    queue.add({ name: 'CLS', value: 0.5, id: 'cls-1' }, home);
    expect(queue.take()).toBeNull();
  });

  it('ignora métricas que no conoce y envía hasta 10 navegaciones', () => {
    const queue = createRumQueue();
    queue.add({ name: 'FID', value: 1, id: 'x' }, home);
    expect(queue.take()).toBeNull();
    for (let i = 0; i < 12; i += 1)
      queue.add({ name: 'TTFB', value: i, id: `t${i}` }, { ...home, key: `k${i}`, path: `/p${i}` });
    const navs = queue.take()?.navs ?? [];
    expect(navs).toHaveLength(10);
    expect(navs[0]?.path).toBe('/p2');
  });
});

describe('shouldReport', () => {
  it('respeta Do Not Track y Global Privacy Control', () => {
    expect(shouldReport({ doNotTrack: '1' }, () => 0)).toBe(false);
    expect(shouldReport({ globalPrivacyControl: true }, () => 0)).toBe(false);
    expect(shouldReport({ doNotTrack: '0' }, () => 0.99)).toBe(true);
  });

  it('no reporta navegadores automatizados (Playwright, Lighthouse)', () => {
    expect(shouldReport({ webdriver: true }, () => 0)).toBe(false);
  });

  it('aplica la tasa de muestreo una vez por carga', () => {
    expect(shouldReport({}, () => 0.4, 0.5)).toBe(true);
    expect(shouldReport({}, () => 0.6, 0.5)).toBe(false);
  });
});

describe('sendRum', () => {
  const payload = {
    v: 1 as const,
    zone: 'web' as const,
    navs: [{ path: '/', type: 'navigate', metrics: { TTFB: 1 } }],
  };

  it('usa sendBeacon con el cuerpo en texto plano', () => {
    const sendBeacon = vi.fn(() => true);
    const fetchImpl = vi.fn();
    sendRum(payload, { sendBeacon }, fetchImpl);
    expect(sendBeacon).toHaveBeenCalledWith(RUM_ENDPOINT, JSON.stringify(payload));
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('si no hay sendBeacon o lo rechaza, usa fetch con keepalive', () => {
    const fetchImpl = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));
    sendRum(payload, { sendBeacon: () => false }, fetchImpl);
    sendRum(payload, {}, fetchImpl);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(fetchImpl).toHaveBeenCalledWith(
      RUM_ENDPOINT,
      expect.objectContaining({ method: 'POST', keepalive: true, body: JSON.stringify(payload) }),
    );
  });
});
