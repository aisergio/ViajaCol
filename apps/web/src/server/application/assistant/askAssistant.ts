import type { AssistantEvent, AssistantRequest } from '@viajacol/contracts/asistente';
import type { PublicEdition } from '@viajacol/contracts/fiestas';
import type { ModelProvider } from '@/server/assistant/providers/provider';
import { selectCandidates, type TripHint } from './candidates';
import { citedCards } from './citations';
import { buildSystemPrompt, toModelMessages, type TripSummaryForPrompt } from './prompt';

/** Contexto de los viajes de quien tiene sesión (data-model.md: TripContext). */
export interface TripContextData {
  prompt: TripSummaryForPrompt[];
  hint: TripHint | null;
}

export interface AskInput {
  request: AssistantRequest;
  /** Hoy en Colombia (AAAA-MM-DD). */
  today: string;
  trips?: TripContextData | null;
  editions?: readonly PublicEdition[] | null;
}

export interface AskDeps {
  provider: ModelProvider;
  timeoutMs?: number;
  maxTokens?: number;
  now?: () => number;
}

export type AskOutcome = 'ok' | 'incompleta' | 'error-proveedor' | 'error-tiempo';

export interface AskStats {
  outcome: AskOutcome;
  firstMs: number | null;
  totalMs: number;
  outChars: number;
  cards: number;
}

export const ASSISTANT_TIMEOUT_MS = 20_000;
export const ASSISTANT_MAX_TOKENS = 400;
const TEMPERATURE = 0.3;

/**
 * Caso de uso del asistente (spec 012, US1 y US2): elige los candidatos, arma las instrucciones, lee el
 * proveedor con un tope de 20 s y entrega los eventos del contrato. Solo lee: no tiene cómo escribir en Mi
 * viaje (FR-013). Al terminar llama a `onFinish` con los datos de operación para el registro, sin texto.
 */
export async function* askAssistant(
  input: AskInput,
  deps: AskDeps,
  onFinish: (stats: AskStats) => void = () => {},
): AsyncGenerator<AssistantEvent> {
  const now = deps.now ?? Date.now;
  const started = now();
  const { request } = input;
  const userTexts = request.messages
    .filter((turn) => turn.role === 'user')
    .map((turn) => turn.content)
    .reverse();
  const candidates = selectCandidates({
    locale: request.locale,
    texts: userTexts,
    today: input.today,
    editions: input.editions,
    trip: input.trips?.hint ?? null,
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), deps.timeoutMs ?? ASSISTANT_TIMEOUT_MS);
  let text = '';
  let firstMs: number | null = null;
  let failed = false;
  try {
    for await (const chunk of deps.provider.stream({
      system: buildSystemPrompt(request.locale, candidates, input.trips?.prompt ?? []),
      messages: toModelMessages(request.messages),
      maxTokens: deps.maxTokens ?? ASSISTANT_MAX_TOKENS,
      temperature: TEMPERATURE,
      signal: controller.signal,
    })) {
      if (controller.signal.aborted) break;
      if (!chunk) continue;
      firstMs ??= now() - started;
      text += chunk;
      yield { type: 'delta', text: chunk };
    }
  } catch {
    failed = true;
  } finally {
    clearTimeout(timer);
  }

  const timedOut = controller.signal.aborted;
  const finish = (outcome: AskOutcome, cards: number) =>
    onFinish({ outcome, firstMs, totalMs: now() - started, outChars: text.length, cards });

  if (!text) {
    yield { type: 'error', code: timedOut ? 'tiempo' : 'proveedor' };
    finish(timedOut ? 'error-tiempo' : 'error-proveedor', 0);
    return;
  }
  const cards = citedCards(text, candidates);
  yield { type: 'cards', cards };
  const outcome = timedOut || failed ? 'incompleta' : 'ok';
  yield { type: 'done', outcome };
  finish(outcome, cards.length);
}
