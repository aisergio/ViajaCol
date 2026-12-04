import { NextResponse } from 'next/server';
import { dayCount } from '@/domain/trip';
import { todayInColombia } from '@viajacol/shell/lib/dates';
import { climateFor } from '@/server/recommender/climate';

/**
 * Clima de los lugares del catálogo para el recomendador (spec 009, contrato `api.md`). La fecha va en
 * la ruta para que CloudFront guarde cada combinación aparte (research D-02). Nunca se genera en el
 * build: depende del día.
 */
export const dynamic = 'force-dynamic';

const FORECAST_CACHE = 'public, max-age=600, s-maxage=3600';
const TYPICAL_CACHE = 'public, max-age=3600, s-maxage=86400';
const MAX_AHEAD_DAYS = 366;
const MAX_DAYS = 21;

const fail = (body: Record<string, string>, status: number) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ desde: string; dias: string }> },
) {
  const { desde, dias } = await params;
  const today = todayInColombia(new Date());
  if (!validDate(desde) || desde < today || dayCount(today, desde) - 1 > MAX_AHEAD_DAYS)
    return fail({ error: 'desde' }, 400);
  const days = Number(dias);
  if (!/^\d{1,2}$/.test(dias) || days < 1 || days > MAX_DAYS) return fail({ error: 'dias' }, 400);

  try {
    const body = await climateFor(desde, days);
    return NextResponse.json(body, {
      headers: { 'Cache-Control': body.mode === 'forecast' ? FORECAST_CACHE : TYPICAL_CACHE },
    });
  } catch (error) {
    console.warn('[clima] no disponible:', error instanceof Error ? error.message : error);
    return fail({ error: 'unavailable' }, 503);
  }
}
