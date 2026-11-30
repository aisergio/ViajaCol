import { create } from 'zustand';

/**
 * Novedades desde la última visita (spec 010, US4; research D-05). Store compartido: la marca «Nuevo»
 * de cada tarjeta y el aviso de la sección leen la misma fecha anterior. En `localStorage` se guarda la
 * fecha de la noticia más reciente ya vista; en memoria, la que había al cargar esta página.
 */
export const NEWS_SEEN_KEY = 'viajacol:novedades-vistas';
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

type SeenStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** Fechas posteriores a la última visita; ninguna en la primera visita. */
export function newsSince(previous: string | null, dates: readonly string[]): string[] {
  return previous === null ? [] : dates.filter((date) => date > previous);
}

function browserStorage(): SeenStorage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

interface NewsSeenState {
  /** La fecha guardada al cargar la página; `null` en la primera visita. */
  previous: string | null;
  /** Ya se leyó y registró esta visita. */
  ready: boolean;
  /** Registra la visita una sola vez por página: lee la fecha anterior y guarda `latest`. */
  visit: (latest: string, storage?: SeenStorage | null) => void;
}

export const useNewsSeenStore = create<NewsSeenState>()((set, get) => ({
  previous: null,
  ready: false,
  visit: (latest, storage = browserStorage()) => {
    if (get().ready) return;
    let previous: string | null = null;
    try {
      const saved = storage?.getItem(NEWS_SEEN_KEY) ?? null;
      previous = saved && ISO_DATE.test(saved) ? saved : null;
      if (previous === null || latest > previous) storage?.setItem(NEWS_SEEN_KEY, latest);
    } catch {
      // Sin localStorage no hay última visita: no se marca nada.
    }
    set({ previous, ready: true });
  },
}));
