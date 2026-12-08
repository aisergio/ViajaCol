import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAssistantStore } from '../model/assistantStore';
import { failureToError, stripCitations, useAssistantViewModel } from './useAssistantViewModel';

function ndjson(lines: object[]): Response {
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream({
      start(controller) {
        for (const line of lines) controller.enqueue(encoder.encode(`${JSON.stringify(line)}\n`));
        controller.close();
      },
    }),
    { headers: { 'content-type': 'application/x-ndjson' } },
  );
}

const CARD = {
  kind: 'plato',
  slug: 'encocado',
  name: 'Encocado',
  region: 'Pacífica',
  href: '/ViajaCol/platos/encocado',
  addable: true,
  window: null,
};

const setup = (fetcher: typeof fetch) =>
  renderHook(() => useAssistantViewModel({ locale: 'es', zone: 'guias', fetcher }));

describe('useAssistantViewModel', () => {
  beforeEach(() => {
    sessionStorage.clear();
    useAssistantStore.getState().reset();
  });

  it('envía la pregunta, recibe el texto, las tarjetas y anuncia la respuesta completa', async () => {
    const fetcher = vi.fn(async () =>
      ndjson([
        { type: 'delta', text: 'Prueba el encocado ' },
        { type: 'delta', text: '[1].' },
        { type: 'cards', cards: [CARD] },
        { type: 'done', outcome: 'ok' },
      ]),
    ) as unknown as typeof fetch;
    const { result } = setup(fetcher);
    act(() => result.current.setInput('¿Qué platos tiene el Pacífico?'));
    expect(result.current.canSend).toBe(true);
    act(() => result.current.send());
    await waitFor(() => expect(result.current.pending).toBe(false));
    const [question, answer] = result.current.turns;
    expect(question).toMatchObject({ role: 'user', content: '¿Qué platos tiene el Pacífico?' });
    expect(answer).toMatchObject({
      role: 'assistant',
      content: 'Prueba el encocado [1].',
      status: 'ok',
    });
    expect(answer?.cards).toEqual([CARD]);
    expect(result.current.announcement).toEqual({ kind: 'answer', text: 'Prueba el encocado.' });
    expect(result.current.input).toBe('');
    const body = JSON.parse((vi.mocked(fetcher).mock.calls[0]![1] as RequestInit).body as string);
    expect(body).toEqual({
      locale: 'es',
      zone: 'guias',
      messages: [{ role: 'user', content: '¿Qué platos tiene el Pacífico?' }],
    });
  });

  it('no envía mensajes vacíos ni de más de 500 caracteres', () => {
    const fetcher = vi.fn() as unknown as typeof fetch;
    const { result } = setup(fetcher);
    act(() => result.current.setInput('   '));
    expect(result.current.canSend).toBe(false);
    act(() => result.current.send());
    act(() => result.current.setInput('a'.repeat(501)));
    expect(result.current.tooLong).toBe(true);
    act(() => result.current.send());
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('muestra el límite con los minutos de espera y reintenta la misma pregunta', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ error: 'limite', scope: 'minuto', retryAfter: 90 }, { status: 429 }),
      )
      .mockResolvedValueOnce(
        ndjson([
          { type: 'delta', text: 'Ahora sí' },
          { type: 'cards', cards: [] },
          { type: 'done', outcome: 'ok' },
        ]),
      );
    const { result } = setup(fetcher as unknown as typeof fetch);
    act(() => result.current.send('hola'));
    await waitFor(() =>
      expect(result.current.turns.at(-1)).toMatchObject({
        status: 'error',
        error: { key: 'limite', minutes: 2 },
      }),
    );
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.turns.at(-1)?.status).toBe('ok'));
    expect(result.current.turns.map((turn) => turn.content)).toEqual(['hola', 'Ahora sí']);
  });

  it('un error del proveedor en el stream y un corte con texto quedan registrados', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(ndjson([{ type: 'error', code: 'tiempo' }]))
      .mockResolvedValueOnce(ndjson([{ type: 'delta', text: 'A medias' }]));
    const { result } = setup(fetcher as unknown as typeof fetch);
    act(() => result.current.send('uno'));
    await waitFor(() => expect(result.current.turns.at(-1)?.error).toEqual({ key: 'tiempo' }));
    act(() => result.current.send('dos'));
    await waitFor(() => expect(result.current.turns.at(-1)?.status).toBe('incompleta'));
  });

  it('sin red marca el error de red y «Nueva conversación» lo borra todo', async () => {
    const fetcher = vi.fn(async () => {
      throw new TypeError('offline');
    }) as unknown as typeof fetch;
    const { result } = setup(fetcher);
    act(() => result.current.send('hola'));
    await waitFor(() => expect(result.current.turns.at(-1)?.error).toEqual({ key: 'red' }));
    act(() => result.current.newConversation());
    expect(result.current.turns).toEqual([]);
    expect(result.current.announcement).toBeNull();
  });

  it('mientras responde anuncia «respondiendo» y no deja enviar otra', async () => {
    let release: (value: Response) => void = () => {};
    const fetcher = vi.fn(() => new Promise<Response>((resolve) => (release = resolve)));
    const { result } = setup(fetcher as unknown as typeof fetch);
    act(() => result.current.send('hola'));
    await waitFor(() => expect(result.current.announcement).toEqual({ kind: 'answering' }));
    act(() => result.current.setInput('otra'));
    expect(result.current.canSend).toBe(false);
    await act(async () => release(ndjson([{ type: 'done', outcome: 'ok' }])));
  });
});

describe('ayudas', () => {
  it('traduce cada falla a su mensaje', () => {
    expect(failureToError({ error: 'limite', scope: 'minuto', retryAfter: 30 })).toEqual({
      key: 'limite',
      minutes: 1,
    });
    expect(failureToError({ error: 'limite', scope: 'dia', retryAfter: 3600 })).toEqual({
      key: 'limiteDia',
    });
    expect(failureToError({ error: 'limite', scope: 'sitio', retryAfter: 3600 })).toEqual({
      key: 'sitio',
    });
    expect(failureToError({ error: 'no-disponible' })).toEqual({ key: 'noDisponible' });
    expect(failureToError({ error: 'entrada' })).toEqual({ key: 'entrada' });
    expect(failureToError({ error: 'origen' })).toEqual({ key: 'red' });
    expect(failureToError({ error: 'proveedor' })).toEqual({ key: 'proveedor' });
  });

  it('quita las marcas de cita sin dejar espacios sueltos', () => {
    expect(stripCitations('Visita [1] y [2].')).toBe('Visita y.');
    expect(stripCitations('Sin citas')).toBe('Sin citas');
  });
});
