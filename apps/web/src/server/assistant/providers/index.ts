import 'server-only';
import type { AssistantConfig } from '../config';
import { type ModelProvider, ProviderUnavailableError } from './provider';
import { createSimulatedProvider } from './simulated';
import { createWorkersAiProvider } from './workers-ai';

/**
 * Fábrica del proveedor según la configuración (spec 012, FR-014; research D-01). El caso de uso recibe el
 * resultado y no sabe cuál es.
 */
export async function createProvider(
  config: AssistantConfig,
  loadToken: (param: string) => Promise<string | null>,
): Promise<ModelProvider> {
  switch (config.provider) {
    case 'simulado':
      return createSimulatedProvider();
    case 'workers-ai': {
      if (!config.cloudflareAccountId || !config.tokenParam)
        throw new ProviderUnavailableError('falta la cuenta o el parámetro del token');
      const token = await loadToken(config.tokenParam);
      if (!token) throw new ProviderUnavailableError('sin token de Workers AI');
      return createWorkersAiProvider({
        accountId: config.cloudflareAccountId,
        token,
        model: config.model,
      });
    }
    case 'bedrock': {
      const { createBedrockProvider } = await import('./bedrock');
      return createBedrockProvider({ region: config.region, model: config.model });
    }
    default:
      throw new ProviderUnavailableError('sin proveedor configurado');
  }
}
