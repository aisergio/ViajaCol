import { type ModelProvider, ProviderError } from './provider';

export interface WorkersAiOptions {
  accountId: string;
  token: string;
  model: string;
  fetcher?: typeof fetch;
}

/** Texto de un evento SSE del endpoint compatible con OpenAI (o del formato propio de Workers AI). */
function textOf(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return '';
  const record = payload as {
    choices?: { delta?: { content?: unknown } }[];
    response?: unknown;
  };
  const content = record.choices?.[0]?.delta?.content ?? record.response;
  return typeof content === 'string' ? content : '';
}

/**
 * Adaptador de Workers AI (spec 012, research D-02): `POST /ai/v1/chat/completions` con `stream: true`. La
 * respuesta llega como SSE (`data: {…}` hasta `data: [DONE]`). El token se lee de SSM y nunca sale del
 * servidor (FR-015).
 */
export function createWorkersAiProvider(options: WorkersAiOptions): ModelProvider {
  const fetcher = options.fetcher ?? fetch;
  const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(options.accountId)}/ai/v1/chat/completions`;
  return {
    name: 'workers-ai',
    async *stream(request) {
      const response = await fetcher(url, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${options.token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: options.model,
          stream: true,
          max_tokens: request.maxTokens,
          temperature: request.temperature,
          messages: [{ role: 'system', content: request.system }, ...request.messages],
          // Gemma 4 razona por defecto y gasta los tokens en `reasoning_content`, que no se muestra: con el
          // tope de 400, la respuesta llegaba vacía y el panel decía «error del proveedor» (evidencia de la 012).
          chat_template_kwargs: { enable_thinking: false },
        }),
        signal: request.signal,
      });
      if (!response.ok || !response.body)
        throw new ProviderError(response.status, `Workers AI respondió ${response.status}`);

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let newline = buffer.indexOf('\n');
          while (newline >= 0) {
            const line = buffer.slice(0, newline).trim();
            buffer = buffer.slice(newline + 1);
            newline = buffer.indexOf('\n');
            if (!line.startsWith('data:')) continue;
            const data = line.slice(5).trim();
            if (data === '[DONE]') return;
            try {
              const text = textOf(JSON.parse(data));
              if (text) yield text;
            } catch {
              // Un evento que no es JSON (comentario o latido) no aporta texto.
            }
          }
        }
      } finally {
        reader.releaseLock();
      }
    },
  };
}
