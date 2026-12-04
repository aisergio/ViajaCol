import type { ItemKind } from '@/domain/trip';
import { hasSessionHint } from '@viajacol/shell/features/account/model/session';

/**
 * Modo de la portada (spec 010, research D-02): `session` con la cookie indicadora de sesión, `draft`
 * con un borrador local con elementos y `none` en los demás casos. Este módulo lo importa la puerta,
 * que viaja a todos los visitantes: no importa el store del borrador (ni Zustand), solo lee su llave.
 */
export type HomeMode = 'session' | 'draft' | 'none';

/** La misma llave de `DRAFT_STORAGE_KEY` (la prueba lo comprueba). */
export const DRAFT_KEY = 'viajacol:mi-viaje-borrador';

type ReadableStorage = Pick<Storage, 'getItem'>;

/** ¿El borrador guardado (formato de `persist` de Zustand) tiene elementos? */
export function draftHasItems(raw: string | null): boolean {
  if (!raw) return false;
  try {
    const items = (JSON.parse(raw) as { state?: { items?: unknown } } | null)?.state?.items;
    return Array.isArray(items) && items.length > 0;
  } catch {
    return false;
  }
}

export function readHomeMode(cookie: string, storage: ReadableStorage | null): HomeMode {
  if (hasSessionHint(cookie)) return 'session';
  try {
    if (storage && draftHasItems(storage.getItem(DRAFT_KEY))) return 'draft';
  } catch {
    // localStorage bloqueado (navegación privada estricta): la portada sigue sin borrador.
  }
  return 'none';
}

/** Elementos por categoría (el borrador no tiene notas, pero se cuentan igual que en el viaje). */
export function draftKinds(items: readonly { kind: ItemKind }[]): Record<ItemKind, number> {
  const kinds: Record<ItemKind, number> = {
    sitio: 0,
    fiesta: 0,
    plato: 0,
    experiencia: 0,
    nota: 0,
  };
  for (const item of items) kinds[item.kind] += 1;
  return kinds;
}
