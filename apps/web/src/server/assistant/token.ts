import 'server-only';
import { fetchSsmParameters, type ParameterFetcher } from '@/server/auth/config';

const TTL_MS = 10 * 60 * 1000;
/** Valor de relleno que Terraform pone mientras no hay token (data-model.md: AssistantConfig). */
export const PLACEHOLDER_TOKEN = 'sin-token';

let cached: { at: number; param: string; value: string | null } | undefined;

/**
 * Token de Workers AI desde SSM Parameter Store (spec 012, FR-015). Se lee en el servidor y queda 10 minutos en
 * memoria; nunca llega al navegador. Sin parámetro o con el relleno, el asistente queda no disponible.
 */
export async function loadWorkersAiToken(
  param: string,
  region = process.env.AWS_REGION ?? 'us-east-2',
  fetchParameters: ParameterFetcher = fetchSsmParameters,
  now = Date.now(),
): Promise<string | null> {
  if (cached && cached.param === param && now - cached.at < TTL_MS) return cached.value;
  let value: string | null = null;
  try {
    const raw = (await fetchParameters([param], region))[param]?.trim() ?? '';
    value = raw && raw !== PLACEHOLDER_TOKEN ? raw : null;
  } catch (error) {
    console.warn('[asistente] no se pudo leer el token', (error as Error | null)?.name);
  }
  cached = { at: now, param, value };
  return value;
}

/** Solo para pruebas. */
export function resetTokenCache() {
  cached = undefined;
}
