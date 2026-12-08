import 'server-only';

/**
 * Configuración del asistente (spec 012, data-model.md: AssistantConfig). Terraform fija las variables de
 * entorno de la función web; cambiar de proveedor es cambiar `ASSISTANT_PROVIDER` y `ASSISTANT_MODEL`
 * (FR-014). Sin proveedor configurado, producción queda «no disponible» y el desarrollo local usa el
 * proveedor simulado, para no mostrar respuestas falsas en el sitio publicado.
 */
export const ASSISTANT_PROVIDERS = ['workers-ai', 'bedrock', 'simulado', 'none'] as const;
export type AssistantProviderName = (typeof ASSISTANT_PROVIDERS)[number];

export interface AssistantLimits {
  perMinute: number;
  perDay: number;
  sitePerDay: number;
}

export interface AssistantConfig {
  provider: AssistantProviderName;
  model: string;
  region: string;
  cloudflareAccountId: string | null;
  tokenParam: string | null;
  limitsTable: string | null;
  limits: AssistantLimits;
}

export const DEFAULT_LIMITS: AssistantLimits = { perMinute: 6, perDay: 30, sitePerDay: 250 };
export const DEFAULT_MODELS: Record<AssistantProviderName, string> = {
  'workers-ai': '@cf/google/gemma-4-26b-a4b-it',
  bedrock: 'us.amazon.nova-2-lite-v1:0',
  simulado: 'simulado',
  none: 'none',
};

function parseLimits(raw: string | undefined): AssistantLimits {
  if (!raw) return DEFAULT_LIMITS;
  const values = raw.split(',').map((part) => Number.parseInt(part.trim(), 10));
  if (values.length !== 3 || values.some((value) => !Number.isInteger(value) || value < 1))
    return DEFAULT_LIMITS;
  const [perMinute, perDay, sitePerDay] = values as [number, number, number];
  return { perMinute, perDay, sitePerDay };
}

function parseProvider(
  raw: string | undefined,
  nodeEnv: string | undefined,
): AssistantProviderName {
  const value = raw?.trim();
  if (value && (ASSISTANT_PROVIDERS as readonly string[]).includes(value))
    return value as AssistantProviderName;
  return nodeEnv === 'production' ? 'none' : 'simulado';
}

export function loadAssistantConfig(
  env: Record<string, string | undefined> = process.env,
): AssistantConfig {
  const provider = parseProvider(env.ASSISTANT_PROVIDER, env.NODE_ENV);
  return {
    provider,
    model: env.ASSISTANT_MODEL?.trim() || DEFAULT_MODELS[provider],
    region: env.AWS_REGION ?? 'us-east-2',
    cloudflareAccountId: env.ASSISTANT_CF_ACCOUNT_ID?.trim() || null,
    tokenParam: env.ASSISTANT_TOKEN_PARAM?.trim() || null,
    limitsTable: env.ASSISTANT_LIMITS_TABLE?.trim() || null,
    limits: parseLimits(env.ASSISTANT_LIMITS),
  };
}
