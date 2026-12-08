import { describe, expect, it } from 'vitest';
import { createSimulatedProvider } from './simulated';

async function collect(iterable: AsyncIterable<string>) {
  let text = '';
  for await (const chunk of iterable) text += chunk;
  return text;
}

const request = (system: string, signal = new AbortController().signal) => ({
  system,
  messages: [{ role: 'user' as const, content: 'hola' }],
  maxTokens: 400,
  temperature: 0.3,
  signal,
});

describe('proveedor simulado', () => {
  it('responde en español con citas a los dos primeros candidatos', async () => {
    const text = await collect(createSimulatedProvider(0).stream(request('Responde en español.')));
    expect(text).toContain('[1]');
    expect(text).toContain('[2]');
    expect(text).toMatch(/^Según el catálogo/);
  });

  it('responde en inglés cuando las instrucciones lo piden', async () => {
    const text = await collect(createSimulatedProvider(0).stream(request('Answer in English.')));
    expect(text).toMatch(/^Based on the catalog/);
  });

  it('entrega varios fragmentos y se detiene si se aborta', async () => {
    const controller = new AbortController();
    const chunks: string[] = [];
    for await (const chunk of createSimulatedProvider(0).stream(request('x', controller.signal))) {
      chunks.push(chunk);
      controller.abort();
    }
    expect(chunks).toHaveLength(1);
    expect(createSimulatedProvider().name).toBe('simulado');
  });
});
