import { NextResponse } from 'next/server';
import { listEditions } from '@/server/application/festivals/use-cases';
import { getFestivalEditionsRepository } from '@/server/festival-services';

/**
 * Ediciones de las fiestas (spec 005, contrato `api.md`). La función lee la tabla en cada petición
 * que le llega, pero CloudFront guarda la respuesta una hora para todos (research D-03), así que casi
 * ninguna visita la invoca. Nunca se genera en el build: las fechas cambian sin publicar.
 */
export const dynamic = 'force-dynamic';

const CDN_CACHE = 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400';

export async function GET() {
  try {
    const body = await listEditions(getFestivalEditionsRepository());
    return NextResponse.json(body, { headers: { 'Cache-Control': CDN_CACHE } });
  } catch (error) {
    console.error('[fiestas] no se pudieron leer las ediciones', (error as Error | null)?.name);
    return NextResponse.json(
      { error: 'unavailable' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
