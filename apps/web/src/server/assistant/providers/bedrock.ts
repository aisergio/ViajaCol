import { type ModelProvider, ProviderUnavailableError } from './provider';

export interface BedrockOptions {
  region: string;
  model: string;
}

/**
 * Adaptador de Amazon Nova 2 Lite por Bedrock ConverseStream (spec 012, research D-03). Necesita el paquete
 * `@aws-sdk/client-bedrock-runtime`, que se instala solo con el permiso del usuario (tarea T028). Hasta
 * entonces, elegir `bedrock` deja el asistente «no disponible» en vez de fallar el build.
 */
export function createBedrockProvider(options: BedrockOptions): ModelProvider {
  throw new ProviderUnavailableError(
    `el adaptador de Bedrock (${options.model}, ${options.region}) espera el SDK de Bedrock`,
  );
}
