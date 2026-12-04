import { randomUUID } from 'node:crypto';
import {
  ADD_ITEM_MAX_BYTES,
  TRIP_API_ERROR_STATUS,
  type TripApiError,
  addItemRequestSchema,
  tripIdSchema,
} from '@viajacol/contracts/mi-viaje';
import { getAccountServices } from '@/server/account-services';
import { addFromCatalog, type TripDeps } from '@/server/application/trips/use-cases';
import { getAuthConfig } from '@/server/auth/auth';
import { sessionHintCookie } from '@/server/auth/cookies';
import { getSessionUser } from '@/server/auth/session';
import { isSameSiteRequest } from '@/server/same-site';
import { catalogTitle } from '@/server/trips/catalog';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'cache-control': 'private, no-store' };
const deps: TripDeps = { newId: () => randomUUID(), now: () => new Date() };
const fail = (error: TripApiError) =>
  Response.json({ error }, { status: TRIP_API_ERROR_STATUS[error], headers: NO_STORE });

type Context = { params: Promise<{ tripId: string }> };

/**
 * Agrega una ficha del catálogo a un viaje desde cualquier zona (spec 014, contrato `mi-viaje` v1). Es
 * una ruta pública que escribe, así que valida todo dentro de sí misma (constitución V): el mismo sitio,
 * el cuerpo con Zod, la sesión y la propiedad del viaje. El usuario sale de la sesión y el nombre de la
 * ficha, del catálogo del servidor.
 */
export async function POST(request: Request, { params }: Context) {
  try {
    const { origin } = await getAuthConfig();
    if (!isSameSiteRequest(request, origin)) return fail('origen');

    if (Number(request.headers.get('content-length') ?? '0') > ADD_ITEM_MAX_BYTES)
      return fail('invalido');
    const raw = await request.text();
    if (raw.length > ADD_ITEM_MAX_BYTES) return fail('invalido');
    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      return fail('invalido');
    }
    const input = addItemRequestSchema.safeParse(data);
    const { tripId } = await params;
    if (!input.success || !tripIdSchema.safeParse(tripId).success) return fail('invalido');

    const user = await getSessionUser(request.headers);
    if (!user) {
      const response = fail('sin-sesion');
      response.headers.append(
        'set-cookie',
        sessionHintCookie('off', origin.startsWith('https://')),
      );
      return response;
    }
    const { locale, kind, slug, day = null } = input.data;
    const { trips } = await getAccountServices();
    const result = await addFromCatalog(
      trips,
      { sub: user.sub },
      tripId,
      kind,
      slug,
      (k, s) => catalogTitle(k, s, locale),
      deps,
      day,
    );
    if (result.ok) return Response.json({ ok: true }, { status: 201, headers: NO_STORE });
    return fail(result.error);
  } catch (error) {
    console.error(
      '[mi-viaje] agregar desde otra zona falló:',
      error instanceof Error ? error.name : error,
    );
    return fail('no-disponible');
  }
}
