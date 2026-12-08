import { ASSISTANT_MAX_CARDS, type AssistantCard } from '@viajacol/contracts/asistente';
import type { Candidate } from './candidates';

const CITATION = /\[(\d{1,2})\]/g;

/**
 * Convierte las citas `[n]` del modelo en tarjetas (spec 012, FR-007; research D-04). Solo valen los números de
 * la lista de candidatos; los repetidos cuentan una vez y salen como máximo 4, en el orden en que se citaron.
 */
export function citedCards(text: string, candidates: readonly Candidate[]): AssistantCard[] {
  const byNumber = new Map(candidates.map((candidate) => [candidate.n, candidate]));
  const cards: AssistantCard[] = [];
  const seen = new Set<number>();
  for (const match of text.matchAll(CITATION)) {
    const n = Number(match[1]);
    const candidate = byNumber.get(n);
    if (!candidate || seen.has(n)) continue;
    seen.add(n);
    cards.push({
      kind: candidate.kind,
      slug: candidate.slug,
      name: candidate.name,
      region: candidate.region || '—',
      href: candidate.href,
      addable: candidate.addable,
      window: candidate.window,
    });
    if (cards.length === ASSISTANT_MAX_CARDS) break;
  }
  return cards;
}
