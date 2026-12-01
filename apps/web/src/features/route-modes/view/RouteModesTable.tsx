'use client';

import { useTranslations } from 'next-intl';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';

/** El código de la tabla (TanStack Query, Zod y la vista) llega en su propio chunk cuando hace falta. */
const RouteModesContent = lazy(() => import('./RouteModesContent'));

/** Distancia a la pantalla desde la que se pide y se dibuja la tabla. */
const ROOT_MARGIN = '600px 0px';

/**
 * Tabla de modos de renderizado (spec 011, US2). Mientras está lejos de la pantalla solo hay un aviso
 * de alto fijo: así la carga de la página no descarga ni dibuja las ~45 filas (SC-001).
 */
export function RouteModesTable() {
  const anchor = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const t = useTranslations('howBuilt.routes');

  useEffect(() => {
    const element = anchor.current;
    if (near || !element || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: ROOT_MARGIN },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [near]);

  const placeholder = (
    <p role="status" className="mt-6 min-h-80 text-muted">
      {t(near ? 'loading' : 'deferred')}
    </p>
  );

  return (
    <div ref={anchor}>
      {near ? (
        <Suspense fallback={placeholder}>
          <RouteModesContent />
        </Suspense>
      ) : (
        placeholder
      )}
    </div>
  );
}
