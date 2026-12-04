import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useVitalsStore } from '../model/vitalsStore';

let reportFn: ((metric: unknown) => void) | undefined;
vi.mock('next/web-vitals', () => ({
  useReportWebVitals: (fn: (metric: unknown) => void) => {
    reportFn = fn;
  },
}));

const { useWebVitalsReporter } = await import('./useWebVitalsReporter');

function setVisibility(state: 'hidden' | 'visible') {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('useWebVitalsReporter', () => {
  const sendBeacon = vi.fn(() => true);

  beforeEach(() => {
    reportFn = undefined;
    sendBeacon.mockClear();
    useVitalsStore.getState().reset();
    Object.defineProperty(navigator, 'sendBeacon', { value: sendBeacon, configurable: true });
    Object.defineProperty(navigator, 'doNotTrack', { value: null, configurable: true });
    window.history.replaceState(null, '', '/ViajaCol/como-esta-hecho');
  });
  afterEach(() => {
    // Desmonta el reporter: sus escuchas de visibilidad no deben pasar a la siguiente prueba.
    cleanup();
    setVisibility('visible');
  });

  it('guarda cada métrica en el store compartido', () => {
    renderHook(() => useWebVitalsReporter());
    reportFn?.({ name: 'TTFB', value: 150, id: 't1', navigationType: 'navigate' });
    const [nav] = useVitalsStore.getState().navigations;
    expect(nav).toMatchObject({ path: '/como-esta-hecho', metrics: { TTFB: { value: 150 } } });
  });

  it('envía un solo beacon al ocultarse la pestaña, con lo que no se había enviado', () => {
    renderHook(() => useWebVitalsReporter());
    reportFn?.({ name: 'TTFB', value: 150, id: 't1', navigationType: 'navigate' });
    reportFn?.({ name: 'FCP', value: 800, id: 'f1', navigationType: 'navigate' });
    setVisibility('hidden');
    expect(sendBeacon).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String((sendBeacon.mock.calls[0] as unknown[])[1]));
    expect(body).toEqual({
      v: 1,
      zone: 'web',
      navs: [{ path: '/como-esta-hecho', type: 'navigate', metrics: { TTFB: 150, FCP: 800 } }],
    });
    setVisibility('visible');
    setVisibility('hidden');
    expect(sendBeacon).toHaveBeenCalledTimes(1);
  });

  it('con Do Not Track mide para el panel, pero no envía nada', () => {
    Object.defineProperty(navigator, 'doNotTrack', { value: '1', configurable: true });
    renderHook(() => useWebVitalsReporter());
    reportFn?.({ name: 'LCP', value: 1200, id: 'l1' });
    setVisibility('hidden');
    expect(useVitalsStore.getState().navigations).toHaveLength(1);
    expect(sendBeacon).not.toHaveBeenCalled();
  });

  it('también envía al cerrar o cambiar de página (pagehide)', () => {
    renderHook(() => useWebVitalsReporter());
    reportFn?.({ name: 'LCP', value: 1200, id: 'l1' });
    window.dispatchEvent(new Event('pagehide'));
    expect(sendBeacon).toHaveBeenCalledTimes(1);
  });
});
