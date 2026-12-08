import 'server-only';

/**
 * Registro estructurado del asistente (spec 012, FR-021 y FR-023; research D-11): una línea JSON por mensaje,
 * que lee el gráfico de Logs Insights del tablero. Solo datos de operación: nunca el texto de los mensajes ni
 * de las respuestas.
 */
export type AssistantLogOutcome =
  | 'ok'
  | 'incompleta'
  | 'error-proveedor'
  | 'error-tiempo'
  | 'limite'
  | 'entrada'
  | 'origen'
  | 'no-disponible';

export interface AssistantLogEntry {
  zone: string;
  locale: string;
  provider: string;
  outcome: AssistantLogOutcome;
  firstMs: number | null;
  totalMs: number;
  inChars: number;
  outChars: number;
  cards: number;
  session: boolean;
  scope?: string;
}

const ALLOWED = [
  'zone',
  'locale',
  'provider',
  'outcome',
  'firstMs',
  'totalMs',
  'inChars',
  'outChars',
  'cards',
  'session',
  'scope',
] as const;

export function assistantLogLine(entry: AssistantLogEntry): string {
  const safe: Record<string, unknown> = { event: 'asistente' };
  for (const key of ALLOWED) if (entry[key] !== undefined) safe[key] = entry[key];
  return JSON.stringify(safe);
}

export function logAssistant(
  entry: AssistantLogEntry,
  write: (line: string) => void = console.log,
) {
  write(assistantLogLine(entry));
}
