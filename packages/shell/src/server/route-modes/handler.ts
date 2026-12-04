import 'server-only';
import { NextResponse } from 'next/server';
import { currentZone } from '../../components/zone';
import { loadRouteModes } from './routeModes';

/**
 * Modos de renderizado del build de la zona que atiende la petición (spec 011; spec 014,
 * contracts/api-eventos.md). La respuesta solo cambia con cada publicación de la zona, que invalida sus
 * rutas en CloudFront: allí puede quedarse un año.
 */
const CDN_CACHE = 'public, max-age=300, s-maxage=31536000';

export async function handleRoutesGet(zone: string = currentZone()) {
  try {
    const routes = await loadRouteModes();
    return NextResponse.json(
      { version: process.env.APP_VERSION ?? 'dev', zone, routes },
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
