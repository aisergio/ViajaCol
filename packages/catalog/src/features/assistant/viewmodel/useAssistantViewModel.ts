'use client';

import { ASSISTANT_MAX_USER_CHARS, type AssistantZone } from '@viajacol/contracts/asistente';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type ChatTurn,
  historyForRequest,
  type TurnError,
  useAssistantStore,
} from '../model/assistantStore';
import { type AssistantFailure, postAssistant } from '../model/readAssistantStream';

/** Error del contrato o del stream → texto que muestra la vista (claves `assistant.errors.*`). */
export function failureToError(
  failure: AssistantFailure | { error: 'proveedor' | 'tiempo' },
): TurnError {
  switch (failure.error) {
    case 'limite':
      if (failure.scope === 'minuto')
        return { key: 'limite', minutes: Math.max(1, Math.ceil(failure.retryAfter / 60)) };
      return { key: failure.scope === 'dia' ? 'limiteDia' : 'sitio' };
    case 'no-disponible':
      return { key: 'noDisponible' };
    case 'entrada':
      return { key: 'entrada' };
    case 'proveedor':
      return { key: 'proveedor' };
    case 'tiempo':
      return { key: 'tiempo' };
    default:
      return { key: 'red' };
  }
}

/** El texto sin las marcas de cita `[n]`, que se muestran como tarjetas. */
export const stripCitations = (text: string) =>
  text
    .replace(/\s?\[\d{1,2}\]/g, '')
    .replace(/\s+([.,;:!?])/g, '$1')
    .trim();

export type Announcement = { kind: 'answering' } | { kind: 'answer'; text: string } | null;

type Options = { locale: 'es' | 'en'; zone: AssistantZone; fetcher?: typeof fetch };

/**
 * ViewModel del asistente (spec 012, US1; constitución II): única puerta de la vista hacia el store y el
 * servicio. Envía la pregunta con el historial de la pestaña, recibe el texto por partes, las tarjetas y el
 * cierre, y traduce las fallas en estados que la vista muestra con su opción de reintentar.
 */
export function useAssistantViewModel({ locale, zone, fetcher }: Options) {
  const turns = useAssistantStore((state) => state.turns);
  const [input, setInput] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    void useAssistantStore.persist.rehydrate();
    return () => abortRef.current?.abort();
  }, []);

  const pending = turns.some((turn) => turn.status === 'streaming');
  const tooLong = input.length > ASSISTANT_MAX_USER_CHARS;
  const canSend = !pending && !tooLong && input.trim().length > 0;

  const ask = useCallback(
    async (text: string) => {
      const store = useAssistantStore.getState();
      store.addTurn('user', text);
      const id = store.addTurn('assistant', '', 'streaming');
      const controller = new AbortController();
      abortRef.current = controller;
      const result = await postAssistant(
        { locale, zone, messages: historyForRequest(useAssistantStore.getState().turns) },
        { fetcher, signal: controller.signal },
      );
      if (!result.ok) {
        store.fail(id, failureToError(result.failure));
        return;
      }
      let ended = false;
      try {
        for await (const event of result.events) {
          if (event.type === 'delta') store.appendDelta(id, event.text);
          else if (event.type === 'cards') store.setCards(id, event.cards);
          else if (event.type === 'done') {
            store.finish(id, event.outcome);
            ended = true;
          } else {
            store.fail(id, failureToError({ error: event.code }));
            ended = true;
          }
        }
      } catch {
        // Corte de red o «Nueva conversación» a mitad del stream.
      }
      if (ended) return;
      const turn = useAssistantStore.getState().turns.find((item) => item.id === id);
      if (!turn) return;
      if (turn.content) store.finish(id, 'incompleta');
      else store.fail(id, { key: 'red' });
    },
    [locale, zone, fetcher],
  );

  const send = useCallback(
    (text?: string) => {
      const value = (text ?? input).trim();
      if (!value || value.length > ASSISTANT_MAX_USER_CHARS || pending) return;
      setInput('');
      void ask(value);
    },
    [ask, input, pending],
  );

  /** Reintenta la última pregunta que terminó en error: quita el par fallido y la vuelve a enviar. */
  const retry = useCallback(() => {
    const current = useAssistantStore.getState().turns;
    const failedIndex = current.findLastIndex(
      (turn) => turn.role === 'assistant' && turn.status === 'error',
    );
    const question = failedIndex > 0 ? current[failedIndex - 1] : undefined;
    if (!question || question.role !== 'user') return;
    useAssistantStore.getState().removeTurns([question.id, current[failedIndex]!.id]);
    void ask(question.content);
  }, [ask]);

  const newConversation = useCallback(() => {
    abortRef.current?.abort();
    useAssistantStore.getState().reset();
    setInput('');
  }, []);

  const last: ChatTurn | undefined = turns.at(-1);
  const announcement: Announcement = pending
    ? { kind: 'answering' }
    : last?.role === 'assistant' && (last.status === 'ok' || last.status === 'incompleta')
      ? { kind: 'answer', text: stripCitations(last.content) }
      : null;

  return {
    turns,
    input,
    setInput,
    canSend,
    tooLong,
    pending,
    send,
    retry,
    newConversation,
    announcement,
    maxChars: ASSISTANT_MAX_USER_CHARS,
  };
}
