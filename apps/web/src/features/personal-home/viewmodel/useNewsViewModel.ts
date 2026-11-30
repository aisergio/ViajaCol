'use client';

import { useEffect } from 'react';
import { newsSince, useNewsSeenStore } from '../model/newsSeen';

/**
 * ViewModel del aviso de novedades (spec 010, US4). Al montar registra la visita en el store compartido
 * (una vez por página) y cuenta las noticias posteriores a la visita anterior.
 */
export function useNewsViewModel(dates: readonly string[]) {
  const latest = dates.reduce((max, date) => (date > max ? date : max), '');
  useEffect(() => {
    if (latest) useNewsSeenStore.getState().visit(latest);
  }, [latest]);
  const previous = useNewsSeenStore((state) => state.previous);
  const ready = useNewsSeenStore((state) => state.ready);
  return { count: ready ? newsSince(previous, dates).length : 0 };
}

/** ¿Lleva «Nuevo» la noticia de esta fecha? Lee el mismo store que el aviso. */
export function useNewsBadgeViewModel(date: string): boolean {
  return useNewsSeenStore(
    (state) => state.ready && state.previous !== null && date > state.previous,
  );
}
