import { NextResponse } from 'next/server';
import { loadPageTemplates } from '@/server/route-modes/routeModes';
import { RUM_MAX_BYTES, routeTemplate, rumPayloadSchema, toEmfLine } from '@/server/rum/rum';
import { takeRumQuota } from '@/server/rum/throttle';

/**
 * RUM (spec 011, contrato `api.md`): recibe las métricas que envía cada página al ocultarse y escribe una
 * línea EMF por navegación; CloudWatch Logs extrae las métricas (research D-01). El envío es público,
 * así que se acota qué se registra y cuánto (research D-05): mismo origen, 4 KB, esquema de Zod,
 * plantilla de ruta sin identificadores y 30 navegaciones por minuto en cada instancia.
 */
export const dynamic = 'force-dynamic';

const noStore = { 'Cache-Control': 'no-store' };
const reject = (error: string, status: number) =>
  NextResponse.json({ error }, { status, headers: noStore });

export async function POST(request: Request) {
  // Los navegadores marcan de dónde sale la petición: un beacon propio es `same-origin`.
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return reject('origin', 403);

  if (Number(request.headers.get('content-length') ?? '0') > RUM_MAX_BYTES)
    return reject('too-large', 413);
  const body = await request.arrayBuffer();
  if (body.byteLength > RUM_MAX_BYTES) return reject('too-large', 413);

  let data: unknown;
  try {
    data = JSON.parse(new TextDecoder().decode(body));
  } catch {
    return reject('invalid', 400);
  }
  const payload = rumPayloadSchema.safeParse(data);
  if (!payload.success) return reject('invalid', 400);

  if (!takeRumQuota(payload.data.navs.length)) return reject('rate', 429);

  const templates = await loadPageTemplates().catch(() => []);
  const timestamp = Date.now();
  for (const nav of payload.data.navs) {
    // Salida estándar → registro de la función → CloudWatch extrae las métricas de la línea EMF.
    console.log(toEmfLine(nav, routeTemplate(nav.path, templates), timestamp));
  }
  return new Response(null, { status: 204, headers: noStore });
}
