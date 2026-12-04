import { TRIP_API_ERROR_STATUS, type TripApiError } from '@viajacol/contracts/mi-viaje';
import { getAccountServices } from '@/server/account-services';
import { listTrips } from '@/server/application/trips/use-cases';
import { getAuthConfig } from '@/server/auth/auth';
import { sessionHintCookie } from '@/server/auth/cookies';
import { getSessionUser } from '@/server/auth/session';
import { isMarkedCrossSite } from '@/server/same-site';
import { toTripSummary } from '@/server/trips/summary';

/** Depende de la sesión: nunca se genera en el build ni se guarda en una caché compartida. */
export const dynamic = 'force-dynamic';

const NO_STORE = { 'cache-control': 'private, no-store' };
const fail = (error: TripApiError) =>
  Response.json({ error }, { status: TRIP_API_ERROR_STATUS[error], headers: NO_STORE });

/**
 * Viajes del usuario para el diálogo «Agregar a Mi viaje» de cualquier zona (spec 014, contrato `mi-viaje`
 * v1). La identidad sale de la sesión; sin sesión responde 401 y borra el indicador, como
 * `/api/cuenta/yo`.
 */
export async function GET(request: Request) {
  if (isMarkedCrossSite(request)) return fail('origen');
  try {
    const user = await getSessionUser(request.headers);
    if (!user) {
      const { origin } = await getAuthConfig();
      const response = fail('sin-sesion');
      response.headers.append(
        'set-cookie',
        sessionHintCookie('off', origin.startsWith('https://')),
      );
      return response;
    }
    const { trips } = await getAccountServices();
    const list = await listTrips(trips, { sub: user.sub });
    return Response.json({ trips: list.map(toTripSummary) }, { headers: NO_STORE });
  } catch (error) {
    console.error(
      '[mi-viaje] /api/mi-viaje/viajes falló:',
      error instanceof Error ? error.name : error,
    );
    return fail('no-disponible');
  }
}
