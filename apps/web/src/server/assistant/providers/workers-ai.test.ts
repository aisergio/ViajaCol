import { describe, expect, it, vi } from 'vitest';
import { ProviderError } from './provider';
import { createWorkersAiProvider } from './workers-ai';

function sse(chunks: string[]): Response {
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
        controller.close();
      },
    }),
    { headers: { 'content-type': 'text/event-stream' } },
  );
}

const request = (signal = new AbortController().signal) => ({
  system: 'Responde en español.',
  messages: [{ role: 'user' as const, content: '¿Qué platos tiene el Pacífico?' }],
  maxTokens: 400,
  temperature: 0.3,
  signal,
});

async function collect(iterable: AsyncIterable<string>) {
  const chunks: string[] = [];
  for await (const chunk of iterable) chunks.push(chunk);
  return chunks;
}

describe('adaptador de Workers AI', () => {
  it('llama al endpoint compatible con OpenAI con el token y el modelo', async () => {
    const fetcher = vi.fn(async () => sse(['data: [DONE]\n\n']));
    const provider = createWorkersAiProvider({
      accountId: 'cuenta',
      token: 'secreto',
      model: '@cf/google/gemma-4-26b-a4b-it',
      fetcher,
    });
    await collect(provider.stream(request()));
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.cloudflare.com/client/v4/accounts/cuenta/ai/v1/chat/completions');
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer secreto');
    const body = JSON.parse(init.body as string);
    expect(body).toMatchObject({
      model: '@cf/google/gemma-4-26b-a4b-it',
      stream: true,
      max_tokens: 400,
      chat_template_kwargs: { enable_thinking: false },
    });
    expect(body.messages[0]).toEqual({ role: 'system', content: 'Responde en español.' });
    expect(provider.name).toBe('workers-ai');
  });

  it('entrega el texto de cada evento, aunque las líneas lleguen partidas, hasta [DONE]', async () => {
    const fetcher = vi.fn(async () =>
      sse([
        'data: {"choices":[{"delta":{"content":"El encocado "}}]}\n\ndata: {"choi',
        'ces":[{"delta":{"content":"[2]"}}]}\n\n: latido\n\ndata: {"response":" y más"}\n\n',
        'data: [DONE]\n\ndata: {"choices":[{"delta":{"content":"después"}}]}\n\n',
      ]),
    );
    const provider = createWorkersAiProvider({ accountId: 'c', token: 't', model: 'm', fetcher });
    expect(await collect(provider.stream(request()))).toEqual(['El encocado ', '[2]', ' y más']);
  });

  it('no entrega el razonamiento del modelo, solo el texto de la respuesta', async () => {
    const fetcher = vi.fn(async () =>
      sse([
        'data: {"choices":[{"delta":{"reasoning_content":"El usuario pregunta por"}}]}\n\n',
        'data: {"choices":[{"delta":{"content":"El Valle de Cocora [1]"}}]}\n\ndata: [DONE]\n\n',
      ]),
    );
    const provider = createWorkersAiProvider({ accountId: 'c', token: 't', model: 'm', fetcher });
    expect(await collect(provider.stream(request()))).toEqual(['El Valle de Cocora [1]']);
  });

  it('convierte una respuesta de error en ProviderError con su estado', async () => {
    for (const status of [401, 429, 503]) {
      const fetcher = vi.fn(async () => new Response('{"errors":[]}', { status }));
      const provider = createWorkersAiProvider({ accountId: 'c', token: 't', model: 'm', fetcher });
      await expect(collect(provider.stream(request()))).rejects.toMatchObject({
        name: 'ProviderError',
        status,
      });
    }
    expect(new ProviderError(null, 'x')).toBeInstanceOf(Error);
  });

  it('pasa la señal de corte a fetch', async () => {
    const controller = new AbortController();
    const fetcher = vi.fn(async (_url: string, init?: RequestInit) => {
      expect(init?.signal).toBe(controller.signal);
      return sse(['data: [DONE]\n\n']);
    });
    const provider = createWorkersAiProvider({
      accountId: 'c',
      token: 't',
      model: 'm',
      fetcher: fetcher as unknown as typeof fetch,
    });
    await collect(provider.stream(request(controller.signal)));
    expect(fetcher).toHaveBeenCalledOnce();
  });
});
