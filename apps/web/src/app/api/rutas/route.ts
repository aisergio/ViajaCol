import { NextResponse } from 'next/server';
import { loadRouteModes } from '@/server/route-modes/routeModes';

/**
 * Modos de renderizado del build que atiende la petición (spec 011, contrato `api.md`, research D-03).
 * La respuesta solo cambia con cada publicación, que invalida `/ViajaCol*` en CloudFront: allí puede
 * quedarse un año. Se lee en cada petición que llega a la función, nunca en el build.
 */
export const dynamic = 'force-dynamic';

const CDN_CACHE = 'public, max-age=300, s-maxage=31536000';

export async function GET() {
  try {
    const routes = await loadRouteModes();
    return NextResponse.json(
      { version: process.env.APP_VERSION ?? 'dev', routes },
      { headers: { 'Cache-Control': CDN_CACHE } },
    );
  } catch (error) {
    console.warn('[rutas] sin manifiestos:', error instanceof Error ? error.message : error);
    return NextResponse.json(
      { error: 'unavailable' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
