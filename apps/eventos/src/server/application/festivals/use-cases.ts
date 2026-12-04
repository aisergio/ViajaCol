import {
  type EditionsResponse,
  type PublicEdition,
  coverageEnd,
  festivalEditionSchema,
  toPublicEdition,
} from '@viajacol/contracts/fiestas';
import type { FestivalEditionsRepository } from './ports';

type Warn = (message: string, festival: string) => void;

function festivalOf(row: unknown): string {
  const festival = (row as { festival?: unknown } | null)?.festival;
  return typeof festival === 'string' ? festival.slice(0, 80) : 'desconocida';
}

/**
 * Las ediciones públicas, ordenadas por inicio (spec 005, FR-003). Una fila que no cumple el esquema
 * se omite y se registra con su slug; el error de la tabla sigue hacia arriba.
 */
export async function listEditions(
  repo: FestivalEditionsRepository,
  warn: Warn = (message, festival) => console.warn(message, festival),
): Promise<EditionsResponse> {
  const rows = await repo.scanAll();
  const editions: PublicEdition[] = [];
  for (const row of rows) {
    const parsed = festivalEditionSchema.safeParse(row);
    if (parsed.success) editions.push(toPublicEdition(parsed.data));
    else warn('[fiestas] edición inválida', festivalOf(row));
  }
  editions.sort((a, b) => a.start.localeCompare(b.start) || a.festival.localeCompare(b.festival));
  return { coverageEnd: coverageEnd(editions), editions };
}
