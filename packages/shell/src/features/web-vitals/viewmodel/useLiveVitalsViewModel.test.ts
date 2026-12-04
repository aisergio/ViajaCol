import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useVitalsStore } from '../model/vitalsStore';
import { navigationTypeKey, useLiveVitalsViewModel } from './useLiveVitalsViewModel';

describe('useLiveVitalsViewModel', () => {
  beforeEach(() => useVitalsStore.getState().reset());

  it('sin mediciones, las cinco métricas están pendientes', () => {
    const { result } = renderHook(() => useLiveVitalsViewModel());
    expect(result.current.current).toBeNull();
    expect(result.current.metrics.map((metric) => [metric.name, metric.status])).toEqual([
      ['LCP', 'pending'],
      ['INP', 'pending'],
      ['CLS', 'pending'],
      ['FCP', 'pending'],
      ['TTFB', 'pending'],
    ]);
  });

  it('muestra la navegación más reciente con su página y sus calificaciones, en vivo', () => {
    const { result } = renderHook(() => useLiveVitalsViewModel());
    const { record } = useVitalsStore.getState();
    act(() => {
      record(
        { name: 'TTFB', value: 900, id: 'a' },
        { key: 'n1', path: '/sitios', type: 'navigate' },
      );
      record(
        { name: 'FCP', value: 700, id: 'b' },
        { key: 'n2', path: '/como-esta-hecho', type: 'soft-navigation' },
      );
    });
    expect(result.current.current).toEqual({ path: '/como-esta-hecho', typeKey: 'soft' });
    expect(result.current.metrics.find((metric) => metric.name === 'FCP')).toEqual({
      name: 'FCP',
      status: 'measured',
      value: 700,
      rating: 'good',
    });
    expect(result.current.previous.map((nav) => nav.path)).toEqual(['/sitios']);
  });

  it('traduce los tipos de navegación a claves de mensajes', () => {
    expect(navigationTypeKey('back-forward-cache')).toBe('bfcache');
    expect(navigationTypeKey('algo-nuevo')).toBe('other');
  });
});
