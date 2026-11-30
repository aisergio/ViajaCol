'use client';

import { useReportWebVitals } from 'next/web-vitals';
import { useCallback, useEffect, useState } from 'react';
import { createRumQueue, sendRum, shouldReport } from '../model/rumQueue';
import { navigationOf, type ReportedMetric, useVitalsStore } from '../model/vitalsStore';

/**
 * ViewModel del reporter (spec 011, FR-006 y FR-008). `useReportWebVitals` entrega cada métrica de la
 * página (también en navegaciones suaves); el reporter la guarda en el store compartido para el panel y
 * la pone en la cola del RUM, que sale en un solo beacon cuando la pestaña se oculta (research D-04).
 */
export function useWebVitalsReporter(): void {
  const record = useVitalsStore((state) => state.record);
  const [queue] = useState(createRumQueue);
  // Se decide una vez por carga: privacidad del navegador y muestreo (research D-06).
  const [enabled] = useState(() => typeof navigator !== 'undefined' && shouldReport(navigator));

  // Debe ser estable: `useReportWebVitals` vuelve a registrar los observadores si cambia.
  const report = useCallback(
    (metric: ReportedMetric) => {
      const nav = navigationOf(metric, window.location.href);
      record(metric, nav);
      if (enabled) queue.add(metric, nav);
    },
    [record, queue, enabled],
  );
  useReportWebVitals(report);

  useEffect(() => {
    if (!enabled) return;
    const flush = () => {
      const payload = queue.take();
      if (payload) sendRum(payload);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', flush);
    };
  }, [enabled, queue]);
}
