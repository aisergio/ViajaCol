/**
 * Puerto del proveedor del modelo (spec 012, research D-01). El caso de uso solo conoce esta interfaz: recibe
 * las instrucciones y los mensajes, y lee fragmentos de texto hasta el final o hasta que la señal se aborte.
 * Cada adaptador (Workers AI, Bedrock, simulado) traduce a su API; cambiar de uno a otro es configuración.
 */
export interface ModelMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ModelRequest {
  system: string;
  messages: ModelMessage[];
  maxTokens: number;
  temperature: number;
  signal: AbortSignal;
}

export interface ModelProvider {
  /** Nombre para la salud y el registro (`workers-ai`, `bedrock`, `simulado`). */
  readonly name: string;
  stream(request: ModelRequest): AsyncIterable<string>;
}

/** El proveedor no está configurado o no tiene credenciales: el servicio responde 503. */
export class ProviderUnavailableError extends Error {
  constructor(reason: string) {
    super(`Proveedor no disponible: ${reason}`);
    this.name = 'ProviderUnavailableError';
  }
}

/** El proveedor respondió con un error (cuota, credencial, caída). */
export class ProviderError extends Error {
  constructor(
    readonly status: number | null,
    message: string,
  ) {
    super(message);
    this.name = 'ProviderError';
  }
}
