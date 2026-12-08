import { describe, expect, it } from 'vitest';
import type { AssistantEvent } from '@viajacol/contracts/asistente';
import { askAssistant } from '@/server/application/assistant/askAssistant';
import type { ModelProvider } from './provider';
import { createSimulatedProvider } from './simulated';
import { createWorkersAiProvider } from './workers-ai';

/**
 * Paridad de proveedores (spec 012, SC-007): el mismo caso del asistente da la misma salida normalizada con
 * cualquier adaptador. Workers AI responde aquí con un `fetch` simulado que manda el mismo texto que el
 * proveedor simulado, en eventos SSE.
 */
const ANSWER =
  'Según el catálogo, te recomiendo empezar por [1] y complementar con [2]. Las dos opciones están en la lista de sugerencias.';

function workersAiWithSameAnswer(): ModelProvider {
  const encoder = new TextEncoder();
  const fetcher = (async () =>
    new Response(
      new ReadableStream({
        start(controller) {
          for (const chunk of ANSWER.match(/.{1,12}/g) ?? [])
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ choices: [{ delta: { content: chunk } }] })}\n\n`,
              ),
            );
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
          controller.close();
        },
      }),
      { headers: { 'content-type': 'text/event-stream' } },
    )) as unknown as typeof fetch;
  return createWorkersAiProvider({ accountId: 'c', token: 't', model: 'm', fetcher });
}

async function normalized(provider: ModelProvider) {
  const events: AssistantEvent[] = [];
  for await (const event of askAssistant(
    {
      request: {
        locale: 'es',
        zone: 'web',
        messages: [{ role: 'user', content: '¿Qué platos típicos tiene el Pacífico?' }],
      },
      today: '2026-12-07',
    },
    { provider },
  ))
    events.push(event);
  const text = events.map((event) => (event.type === 'delta' ? event.text : '')).join('');
  return {
    text,
    cards: events.flatMap((event) => (event.type === 'cards' ? event.cards : [])),
    end: events.at(-1),
  };
}

describe('paridad de proveedores', () => {
  it('Workers AI y el simulado producen el mismo texto, las mismas tarjetas y el mismo cierre', async () => {
    const simulated = await normalized(createSimulatedProvider(0));
    const workersAi = await normalized(workersAiWithSameAnswer());
    expect(simulated.text).toBe(ANSWER);
    expect(workersAi).toEqual(simulated);
    expect(workersAi.cards).toHaveLength(2);
    expect(workersAi.end).toEqual({ type: 'done', outcome: 'ok' });
  });
});
