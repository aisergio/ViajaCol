import 'server-only';
import { NextResponse } from 'next/server';
import { currentZone } from '../../components/zone';
import { loadPageTemplates } from '../route-modes/routeModes';
import { RUM_MAX_BYTES, routeTemplate, rumPayloadSchema, toEmfLine } from './rum';
import { takeRumQuota } from './throttle';

const noStore = { 'Cache-Control': 'no-store' };
const reject = (error: string, status: number) =>
  NextResponse.json({ error }, { status, headers: noStore });

/**
 * RUM distribuido (spec 011; spec 014, contracts/rum.md). Cada zona monta este manejador en su ruta y
 * escribe una línea EMF por navegación, con la dimensión `Zone` igual a su zona y la ruta calculada con las
 * plantillas de su propio build. El envío es público, así que se acota qué se registra y cuánto: mismo
 * origen, 4 KB, el contrato `rum` v1, la zona que corresponde y 30 navegaciones por minuto por instancia.
 */
export async function handleRumPost(request: Request, zone: string = currentZone()) {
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
  // `zone` es opcional (cambio compatible del contrato); si llega, tiene que ser esta zona.
  if (payload.data.zone !== undefined && payload.data.zone !== zone) return reject('invalid', 400);

  if (!takeRumQuota(payload.data.navs.length)) return reject('rate', 429);

  const templates = await loadPageTemplates().catch(() => []);
  const timestamp = Date.now();
  for (const nav of payload.data.navs) {
    // Salida estándar → registro de la función de la zona → CloudWatch extrae las métricas.
    console.log(toEmfLine(nav, routeTemplate(nav.path, templates), timestamp, zone));
  }
  return new Response(null, { status: 204, headers: noStore });
}
