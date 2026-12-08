import type { ModelProvider, ModelRequest } from './provider';

const ANSWERS = {
  es: 'Según el catálogo, te recomiendo empezar por [1] y complementar con [2]. Las dos opciones están en la lista de sugerencias.',
  en: 'Based on the catalog, I recommend starting with [1] and adding [2]. Both options are in the suggestions list.',
} as const;

/**
 * Proveedor simulado (spec 012, FR-016): respuestas fijas que citan los dos primeros candidatos, en
 * fragmentos, para las pruebas, el E2E y el desarrollo local. Nunca llama a un modelo.
 */
export function createSimulatedProvider(delayMs = 15): ModelProvider {
  return {
    name: 'simulado',
    async *stream(request: ModelRequest) {
      const english = request.system.includes('Answer in English');
      const words = (english ? ANSWERS.en : ANSWERS.es).split(' ');
      for (let index = 0; index < words.length; index += 3) {
        if (request.signal.aborted) return;
        if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
        const chunk = words.slice(index, index + 3).join(' ');
        yield index + 3 < words.length ? `${chunk} ` : chunk;
      }
    },
  };
}
