import { describe, expect, it, vi } from 'vitest';
import { parseNdjson, postAssistant } from './readAssistantStream';

function streamOf(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}

async function collect<T>(iterable: AsyncIterable<T>): Promise<T[]> {
  const items: T[] = [];
  for await (const item of iterable) items.push(item);
  return items;
}

const request = {
  locale: 'es' as const,
  zone: 'web' as const,
  messages: [{ role: 'user' as const, content: 'hola' }],
};

describe('parseNdjson', () => {
  it('une las líneas partidas entre fragmentos y descarta las inválidas', async () => {
    const events = await collect(
      parseNdjson(
        streamOf([
          '{"type":"delta","te',
          'xt":"Hola "}\n{"type":"delta","text":"mundo"}\n',
          'no es json\n{"type":"otro"}\n',
          '{"type":"done","outcome":"ok"}',
        ]),
      ),
    );
    expect(events).toEqual([
      { type: 'delta', text: 'Hola ' },
      { type: 'delta', text: 'mundo' },
      { type: 'done', outcome: 'ok' },
    ]);
  });
});

describe('postAssistant', () => {
  it('envía la pregunta por POST al servicio de web y entrega los eventos', async () => {
    const fetcher = vi.fn(
      async () =>
        new Response(streamOf(['{"type":"cards","cards":[]}\n']), {
          headers: { 'content-type': 'application/x-ndjson' },
        }),
    );
    const result = await postAssistant(request, { fetcher });
    expect(fetcher).toHaveBeenCalledWith(
      '/ViajaCol/api/asistente',
      expect.objectContaining({ method: 'POST', body: JSON.stringify(request) }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(await collect(result.events)).toEqual([{ type: 'cards', cards: [] }]);
  });

  it('devuelve el error del contrato cuando la respuesta no es un stream', async () => {
    const fetcher = vi.fn(async () =>
      Response.json({ error: 'limite', scope: 'minuto', retryAfter: 30 }, { status: 429 }),
    );
    expect(await postAssistant(request, { fetcher })).toEqual({
      ok: false,
      failure: { error: 'limite', scope: 'minuto', retryAfter: 30 },
    });
  });

  it('trata la falta de red y los cuerpos desconocidos como falla de red', async () => {
    const offline = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    expect(await postAssistant(request, { fetcher: offline })).toEqual({
      ok: false,
      failure: { error: 'red' },
    });
    const html = vi.fn(async () => new Response('<html>', { status: 502 }));
    expect(await postAssistant(request, { fetcher: html })).toEqual({
      ok: false,
      failure: { error: 'red' },
    });
  });
});
