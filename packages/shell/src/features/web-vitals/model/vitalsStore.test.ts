import { beforeEach, describe, expect, it } from 'vitest';
import { MAX_NAVIGATIONS, navigationOf, pagePath, useVitalsStore } from './vitalsStore';

const metric = (name: string, value: number, extra: Record<string, unknown> = {}) => ({
  name,
  value,
  id: `v5-${name}-${value}`,
  ...extra,
});

describe('vitalsStore', () => {
  beforeEach(() => useVitalsStore.getState().reset());

  it('quita el basePath, la consulta y la barra final de la página', () => {
    expect(pagePath('http://localhost/ViajaCol')).toBe('/');
    expect(pagePath('http://localhost/ViajaCol/en/sitios/?q=a#x')).toBe('/en/sitios');
    expect(pagePath('/ViajaCol/como-esta-hecho')).toBe('/como-esta-hecho');
  });

  it('identifica la navegación por su id o, sin él, por tipo y página', () => {
    expect(navigationOf(metric('LCP', 1), 'http://localhost/ViajaCol/sitios')).toEqual({
      key: 'navigate:/sitios',
      path: '/sitios',
      type: 'navigate',
    });
    expect(
      navigationOf(
        metric('LCP', 1, {
          navigationId: 7,
          navigationType: 'soft-navigation',
          navigationURL: 'http://localhost/ViajaCol/platos',
        }),
        'http://localhost/ViajaCol/sitios',
      ),
    ).toEqual({ key: '7', path: '/platos', type: 'soft-navigation' });
  });

  it('guarda el último valor de cada métrica con su calificación', () => {
    const nav = { key: 'n1', path: '/', type: 'navigate' };
    const { record } = useVitalsStore.getState();
    record(metric('LCP', 2000.4), nav);
    record(metric('LCP', 4500), nav);
    record(metric('CLS', 0.05), nav);
    record(metric('FID', 3), nav);
    const [saved] = useVitalsStore.getState().navigations;
    expect(saved?.metrics).toEqual({
      LCP: { value: 4500, rating: 'poor' },
      CLS: { value: 0.05, rating: 'good' },
    });
  });

  it('conserva el orden de llegada y solo las últimas navegaciones', () => {
    const { record } = useVitalsStore.getState();
    for (let i = 0; i < MAX_NAVIGATIONS + 2; i += 1)
      record(metric('TTFB', 100 + i), { key: `n${i}`, path: `/p${i}`, type: 'navigate' });
    record(metric('LCP', 900), { key: 'n5', path: '/p5', type: 'navigate' });
    const keys = useVitalsStore.getState().navigations.map((entry) => entry.key);
    expect(keys).toHaveLength(MAX_NAVIGATIONS);
    expect(keys[0]).toBe('n2');
    expect(keys.at(-1)).toBe('n11');
  });
});
