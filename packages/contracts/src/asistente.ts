import { z } from 'zod';
import { CATALOG_KINDS, catalogSlugSchema } from './mi-viaje';

/**
 * Contrato `asistente` v1 (spec 012, contracts/api-asistente.md): el servicio del asistente vive en la zona web
 * y lo usan las tres zonas por el mismo origen. La respuesta correcta es NDJSON: un `AssistantEvent` por línea.
 */
export const ASSISTANT_API = '/api/asistente';

/** Historial que viaja al servidor (data-model.md: AssistantRequest.messages). */
export const ASSISTANT_MAX_TURNS = 6;
export const ASSISTANT_MAX_USER_CHARS = 500;
export const ASSISTANT_MAX_ASSISTANT_CHARS = 1200;
export const ASSISTANT_MAX_CARDS = 4;

export const ASSISTANT_ZONES = ['web', 'eventos', 'guias'] as const;
export type AssistantZone = (typeof ASSISTANT_ZONES)[number];

export const ASSISTANT_CARD_KINDS = [...CATALOG_KINDS, 'guia'] as const;
export type AssistantCardKind = (typeof ASSISTANT_CARD_KINDS)[number];

const userTurn = z.object({
  role: z.literal('user'),
  content: z
    .string()
    .max(ASSISTANT_MAX_USER_CHARS)
    .refine((text) => text.trim().length > 0, 'vacío'),
});
const assistantTurn = z.object({
  role: z.literal('assistant'),
  content: z.string().max(ASSISTANT_MAX_ASSISTANT_CHARS),
});
export const assistantTurnSchema = z.discriminatedUnion('role', [userTurn, assistantTurn]);
export type AssistantTurn = z.infer<typeof assistantTurnSchema>;

export const assistantRequestSchema = z.object({
  locale: z.enum(['es', 'en']),
  zone: z.enum(ASSISTANT_ZONES),
  messages: z
    .array(assistantTurnSchema)
    .min(1)
    .max(ASSISTANT_MAX_TURNS)
    .refine((turns) => turns.at(-1)?.role === 'user', 'el último turno es de la persona'),
});
export type AssistantRequest = z.infer<typeof assistantRequestSchema>;

const isoDate = z.iso.date();

/** Tarjeta validada contra el catálogo (data-model.md: AssistantCard). */
export const assistantCardSchema = z.object({
  kind: z.enum(ASSISTANT_CARD_KINDS),
  slug: catalogSlugSchema,
  name: z.string().min(1).max(120),
  region: z.string().min(1).max(60),
  href: z.string().regex(/^\/ViajaCol(?:\/[a-z0-9-]+)*$/),
  addable: z.boolean(),
  window: z.object({ start: isoDate, end: isoDate }).nullable(),
});
export type AssistantCard = z.infer<typeof assistantCardSchema>;

export const assistantEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('delta'), text: z.string().max(4000) }),
  z.object({
    type: z.literal('cards'),
    cards: z.array(assistantCardSchema).max(ASSISTANT_MAX_CARDS),
  }),
  z.object({ type: z.literal('done'), outcome: z.enum(['ok', 'incompleta']) }),
  z.object({ type: z.literal('error'), code: z.enum(['proveedor', 'tiempo']) }),
]);
export type AssistantEvent = z.infer<typeof assistantEventSchema>;

export const ASSISTANT_LIMIT_SCOPES = ['minuto', 'dia', 'sitio'] as const;
export type AssistantLimitScope = (typeof ASSISTANT_LIMIT_SCOPES)[number];

/** Errores sin streaming (data-model.md: AssistantError). */
export const assistantErrorSchema = z.discriminatedUnion('error', [
  z.object({ error: z.literal('entrada') }),
  z.object({ error: z.literal('origen') }),
  z.object({
    error: z.literal('limite'),
    scope: z.enum(ASSISTANT_LIMIT_SCOPES),
    retryAfter: z.number().int().min(1),
  }),
  z.object({ error: z.literal('no-disponible') }),
]);
export type AssistantError = z.infer<typeof assistantErrorSchema>;

export const ASSISTANT_ERROR_STATUS = {
  entrada: 400,
  origen: 403,
  limite: 429,
  'no-disponible': 503,
} as const satisfies Record<AssistantError['error'], number>;

/** Salud del servicio para la prueba de humo (no llama al modelo). */
export const assistantHealthSchema = z.object({
  status: z.literal('ok'),
  zone: z.literal('web'),
  provider: z.string().min(1),
});
