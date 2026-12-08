import {
  ASSISTANT_ERROR_STATUS,
  type AssistantError,
  type AssistantRequest,
  assistantRequestSchema,
} from '@viajacol/contracts/asistente';
import { todayInColombia } from '@viajacol/shell/lib/dates';
import { getAccountServices } from '@/server/account-services';
import { askAssistant, type TripContextData } from '@/server/application/assistant/askAssistant';
import { type CounterStore, checkLimits } from '@/server/application/assistant/limits';
import { buildTripContext } from '@/server/application/assistant/tripContext';
import { listTrips } from '@/server/application/trips/use-cases';
import { loadAssistantConfig } from '@/server/assistant/config';
import { createMemoryCounterStore, getDynamoCounterStore } from '@/server/assistant/dynamo-limits';
import { type AssistantLogEntry, logAssistant } from '@/server/assistant/log';
import { createProvider } from '@/server/assistant/providers';
import { loadWorkersAiToken } from '@/server/assistant/token';
import { visitorId } from '@/server/assistant/visitor';
import { getAuthConfig } from '@/server/auth/auth';
import { getSessionUser } from '@/server/auth/session';
import { loadEditions } from '@/server/fiestas-client';
import { isMarkedCrossSite, isSameSiteRequest } from '@/server/same-site';

/** Depende de la sesión y de los límites: nunca se genera en el build ni se guarda en caché. */
export const dynamic = 'force-dynamic';

const NO_STORE = { 'cache-control': 'private, no-store' };
const LOCAL_SECRET = 'asistente-local-sin-secreto-de-sesion';
let localCounters: CounterStore | undefined;

function fail(error: AssistantError, extraHeaders: Record<string, string> = {}) {
  return Response.json(error, {
    status: ASSISTANT_ERROR_STATUS[error.error],
    headers: { ...NO_STORE, ...extraHeaders },
  });
}

async function authContext() {
  try {
    const config = await getAuthConfig();
    return { origin: config.origin, secret: config.secret };
  } catch {
    // Desarrollo local o E2E sin cuenta configurada: sin sesión y con un secreto local para el visitante.
    return { origin: null, secret: LOCAL_SECRET };
  }
}

async function tripContext(request: Request, today: string, locale: AssistantRequest['locale']) {
  try {
    const user = await getSessionUser(request.headers);
    if (!user) return { trips: null as TripContextData | null, session: false };
    const { trips } = await getAccountServices();
    return {
      trips: buildTripContext(await listTrips(trips, { sub: user.sub }), today, locale),
      session: true,
    };
  } catch {
    return { trips: null, session: false };
  }
}

/** Salud del asistente para la prueba de humo (FR-024): no llama al modelo ni toca los contadores. */
export function GET() {
  return Response.json(
    { status: 'ok', zone: 'web', provider: loadAssistantConfig().provider },
    { headers: NO_STORE },
  );
}

/**
 * Asistente de viaje (spec 012, contracts/api-asistente.md). Atiende a las tres zonas por el mismo origen:
 * valida el origen y la entrada, comprueba el proveedor y los límites, suma el contexto del viaje si hay
 * sesión y responde NDJSON a medida que llega el texto.
 */
export async function POST(request: Request) {
  const started = Date.now();
  const config = loadAssistantConfig();
  const log = (entry: Partial<AssistantLogEntry> & Pick<AssistantLogEntry, 'outcome'>) =>
    logAssistant({
      zone: 'desconocida',
      locale: 'es',
      provider: config.provider,
      firstMs: null,
      totalMs: Date.now() - started,
      inChars: 0,
      outChars: 0,
      cards: 0,
      session: false,
      ...entry,
    });

  const auth = await authContext();
  const sameSite = auth.origin
    ? isSameSiteRequest(request, auth.origin)
    : !isMarkedCrossSite(request);
  if (!sameSite) {
    log({ outcome: 'origen' });
    return fail({ error: 'origen' });
  }

  const parsed = assistantRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    log({ outcome: 'entrada' });
    return fail({ error: 'entrada' });
  }
  const body = parsed.data;
  const inChars = body.messages.at(-1)?.content.length ?? 0;
  const base = { zone: body.zone, locale: body.locale, inChars };

  let provider;
  try {
    provider = await createProvider(config, (param) => loadWorkersAiToken(param, config.region));
  } catch {
    log({ ...base, outcome: 'no-disponible' });
    return fail({ error: 'no-disponible' });
  }

  const counters = config.limitsTable
    ? await getDynamoCounterStore(config.limitsTable, config.region)
    : (localCounters ??= createMemoryCounterStore());
  const limit = await checkLimits(counters, visitorId(request.headers, auth.secret), config.limits);
  if (!limit.ok) {
    log({ ...base, outcome: 'limite', scope: limit.scope });
    return fail(
      { error: 'limite', scope: limit.scope, retryAfter: limit.retryAfter },
      { 'retry-after': String(limit.retryAfter) },
    );
  }

  const today = todayInColombia(new Date());
  const [context, editions] = await Promise.all([
    tripContext(request, today, body.locale),
    loadEditions().catch(() => null),
  ]);

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of askAssistant(
          { request: body, today, trips: context.trips, editions: editions?.editions ?? null },
          { provider },
          (stats) =>
            log({
              ...base,
              provider: provider.name,
              session: context.session,
              outcome: stats.outcome,
              firstMs: stats.firstMs,
              outChars: stats.outChars,
              cards: stats.cards,
            }),
        ))
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { 'content-type': 'application/x-ndjson; charset=utf-8', ...NO_STORE },
  });
}
