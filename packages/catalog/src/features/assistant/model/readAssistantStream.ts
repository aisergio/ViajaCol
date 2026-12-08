import {
  ASSISTANT_API,
  type AssistantError,
  type AssistantEvent,
  type AssistantRequest,
  assistantErrorSchema,
  assistantEventSchema,
} from '@viajacol/contracts/asistente';

/**
 * Servicio de cliente del asistente (spec 012, Model; contracts/api-asistente.md). Envía la pregunta al
 * servicio de la zona web por el mismo origen y entrega los eventos NDJSON a medida que llegan. Las líneas
 * pueden partirse entre fragmentos de red; una línea que no cumple el contrato se descarta.
 */
export type AssistantFailure = AssistantError | { error: 'red' };

export type AssistantResponse =
  { ok: true; events: AsyncIterable<AssistantEvent> } | { ok: false; failure: AssistantFailure };

export const assistantUrl = () => `/ViajaCol${ASSISTANT_API}`;

export async function* parseNdjson(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<AssistantEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const parseLine = (line: string): AssistantEvent | null => {
    if (!line.trim()) return null;
    try {
      const parsed = assistantEventSchema.safeParse(JSON.parse(line));
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  };
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let newline = buffer.indexOf('\n');
      while (newline >= 0) {
        const event = parseLine(buffer.slice(0, newline));
        buffer = buffer.slice(newline + 1);
        if (event) yield event;
        newline = buffer.indexOf('\n');
      }
    }
    buffer += decoder.decode();
    const last = parseLine(buffer);
    if (last) yield last;
  } finally {
    reader.releaseLock();
  }
}

export async function postAssistant(
  request: AssistantRequest,
  options: { fetcher?: typeof fetch; signal?: AbortSignal } = {},
): Promise<AssistantResponse> {
  const fetcher = options.fetcher ?? fetch;
  let response: Response;
  try {
    response = await fetcher(assistantUrl(), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(request),
      signal: options.signal,
    });
  } catch {
    return { ok: false, failure: { error: 'red' } };
  }
  const isStream = (response.headers.get('content-type') ?? '').includes('application/x-ndjson');
  if (response.ok && isStream && response.body)
    return { ok: true, events: parseNdjson(response.body) };
  try {
    const parsed = assistantErrorSchema.safeParse(await response.json());
    if (parsed.success) return { ok: false, failure: parsed.data };
  } catch {
    // Cuerpo vacío o que no es JSON: se trata como falla de red.
  }
  return { ok: false, failure: { error: 'red' } };
}
