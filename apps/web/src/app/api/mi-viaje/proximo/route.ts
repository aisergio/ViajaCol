import { todayInColombia } from '@viajacol/shell/lib/dates';
import { getAccountServices } from '@/server/account-services';
import { nextTripSummary } from '@/server/application/trips/use-cases';
import { getAuthConfig } from '@/server/auth/auth';
import { sessionHintCookie } from '@/server/auth/cookies';
import { getSessionUser } from '@/server/auth/session';

/** Depende de la sesión: nunca se genera en el build ni se guarda en una caché compartida. */
export const dynamic = 'force-dynamic';

const NO_STORE = { 'cache-control': 'private, no-store' };

/**
 * Resumen del próximo viaje para la portada (spec 010, contracts/api.md). Solo lo pide el navegador
 * cuando existe la cookie indicadora. La identidad sale de la sesión; sin sesión responde 401 y borra
 * el indicador, como `/api/cuenta/yo` (research D-03).
 */
export async function GET(request: Request) {
  try {
    const user = await getSessionUser(request.headers);
    if (!user) {
      const { origin } = await getAuthConfig();
      const response = Response.json({ error: 'sin-sesion' }, { status: 401, headers: NO_STORE });
      response.headers.append(
        'set-cookie',
        sessionHintCookie('off', origin.startsWith('https://')),
      );
      return response;
    }
    const { trips } = await getAccountServices();
    const body = await nextTripSummary(trips, { sub: user.sub }, todayInColombia(new Date()));
    return Response.json(body, { headers: NO_STORE });
  } catch (error) {
    console.error(
      '[mi-viaje] /api/mi-viaje/proximo falló:',
      error instanceof Error ? error.name : error,
    );
    return Response.json({ error: 'no-disponible' }, { status: 503, headers: NO_STORE });
  }
}
