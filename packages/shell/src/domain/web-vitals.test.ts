import { describe, expect, it } from 'vitest';
import { formatMetric, isMetricName, METRIC_NAMES, rateMetric, roundMetric } from './web-vitals';

describe('web-vitals (dominio)', () => {
  it('conoce las cinco métricas en el orden del panel', () => {
    expect(METRIC_NAMES).toEqual(['LCP', 'INP', 'CLS', 'FCP', 'TTFB']);
    expect(isMetricName('LCP')).toBe(true);
    expect(isMetricName('FID')).toBe(false);
  });

  it('califica con los umbrales de web.dev (el límite bueno es inclusivo)', () => {
    expect(rateMetric('LCP', 2500)).toBe('good');
    expect(rateMetric('LCP', 2501)).toBe('needs-improvement');
    expect(rateMetric('LCP', 4001)).toBe('poor');
    expect(rateMetric('INP', 200)).toBe('good');
    expect(rateMetric('INP', 500)).toBe('needs-improvement');
    expect(rateMetric('CLS', 0.1)).toBe('good');
    expect(rateMetric('CLS', 0.26)).toBe('poor');
    expect(rateMetric('FCP', 1900)).toBe('needs-improvement');
    expect(rateMetric('TTFB', 1801)).toBe('poor');
  });

  it('redondea milisegundos a enteros y CLS a cuatro decimales', () => {
    expect(roundMetric('LCP', 1234.56)).toBe(1235);
    expect(roundMetric('CLS', 0.123456)).toBe(0.1235);
  });

  it('formatea en segundos desde un segundo, en milisegundos antes y CLS sin unidad', () => {
    expect(formatMetric('LCP', 1534, 'es')).toBe('1,53 s');
    expect(formatMetric('LCP', 1534, 'en')).toBe('1.53 s');
    expect(formatMetric('INP', 96, 'es')).toBe('96 ms');
    expect(formatMetric('CLS', 0.0213, 'es')).toBe('0,021');
  });
});
