/**
 * Cuenta regresiva de una edición (spec 005, US3; research D-07). Las fechas son de Colombia, que no
 * cambia de hora: la fiesta empieza a la medianoche (UTC−5) de su primer día y termina a la medianoche
 * siguiente a su último día. Sin segundos.
 */
export type Countdown =
  | { kind: 'days'; count: number }
  | { kind: 'hours'; count: number }
  | { kind: 'ongoing'; end: string }
  | { kind: 'past' };

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/** Medianoche de Colombia al empezar una fecha `AAAA-MM-DD`. */
export function colombiaMidnight(isoDate: string): number {
  return Date.parse(`${isoDate}T00:00:00-05:00`);
}

export function countdown(now: number, edition: { start: string; end: string }): Countdown {
  const start = colombiaMidnight(edition.start);
  const finish = colombiaMidnight(edition.end) + DAY_MS;
  if (now >= finish) return { kind: 'past' };
  if (now >= start) return { kind: 'ongoing', end: edition.end };
  const remaining = start - now;
  // Como el inicio es una medianoche, redondear hacia arriba da los días calendario que faltan.
  if (remaining >= DAY_MS) return { kind: 'days', count: Math.ceil(remaining / DAY_MS) };
  return { kind: 'hours', count: Math.ceil(remaining / HOUR_MS) };
}
