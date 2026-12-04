import { z } from 'zod';

/**
 * Contrato `fiestas` v1 (spec 014, contracts/api-eventos.md). Lo publica la zona eventos en
 * `GET /api/fiestas` y lo consumen la zona web (portada personalizada, recomendador y fiestas del viaje)
 * y la propia zona eventos. Un campo nuevo opcional entra en v1; un cambio incompatible publica v2 al lado.
 */
export const FIESTAS_API = '/api/fiestas';
export const FIESTAS_CONTRACT_VERSION = 1;

/**
 * Edición de una fiesta del catálogo (spec 005, data-model): las fechas viven en la tabla de
 * ediciones, no en el contenido. Las fechas son locales de Colombia, en formato `AAAA-MM-DD`.
 */
export const EDITION_STATUSES = ['confirmed', 'estimated'] as const;
export type EditionStatus = (typeof EDITION_STATUSES)[number];

const DAY_MS = 86_400_000;
/** La fiesta más larga del catálogo (San Pacho) dura 17 días; 45 deja margen sin admitir errores. */
export const MAX_EDITION_DAYS = 45;

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const isoDate = z.iso.date();
const note = z.object({ es: z.string().min(3).max(120), en: z.string().min(3).max(120) });

function fromIso(date: string): number {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  return Date.UTC(year, month - 1, day);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((fromIso(to) - fromIso(from)) / DAY_MS);
}

const editionFields = z.object({
  festival: slug,
  start: isoDate,
  end: isoDate,
  status: z.enum(EDITION_STATUSES),
  source: z
    .url()
    .max(500)
    .refine((url) => url.startsWith('https://'), { message: 'la fuente debe usar https' }),
  note: note.nullable().optional(),
});

/** La fila completa de la tabla: la regla solo existe en las estimadas (research D-10). */
export const festivalEditionSchema = editionFields
  .extend({ rule: z.string().min(5).max(200).nullable().optional() })
  .refine((edition) => edition.end >= edition.start, { message: 'el fin es anterior al inicio' })
  .refine((edition) => daysBetween(edition.start, edition.end) < MAX_EDITION_DAYS, {
    message: `una edición dura ${MAX_EDITION_DAYS} días o menos`,
  })
  .refine((edition) => (edition.status === 'estimated') === Boolean(edition.rule), {
    message: 'solo las ediciones estimadas llevan regla, y todas la llevan',
  });

export type FestivalEdition = z.infer<typeof festivalEditionSchema>;

/** Lo que publica la API: sin la regla, que es documentación interna de la semilla. */
export const publicEditionSchema = editionFields
  .extend({ note: note.nullable() })
  .refine((edition) => edition.end >= edition.start, { message: 'el fin es anterior al inicio' });

export type PublicEdition = z.infer<typeof publicEditionSchema>;

export const editionsResponseSchema = z.object({
  coverageEnd: isoDate.nullable(),
  editions: z.array(publicEditionSchema).max(500),
});

export type EditionsResponse = z.infer<typeof editionsResponseSchema>;

export function toPublicEdition(edition: Omit<FestivalEdition, 'rule'> & { rule?: unknown }) {
  const { festival, start, end, status, source } = edition;
  return {
    festival,
    start,
    end,
    status,
    source,
    note: edition.note ?? null,
  } satisfies PublicEdition;
}

type DateRange = { startDate: string; endDate: string };
type EditionDates = Pick<PublicEdition, 'start' | 'end'>;

/** Una edición y un viaje se cruzan si comparten al menos un día (los extremos cuentan). */
export function overlapsTrip(edition: EditionDates, trip: DateRange): boolean {
  return edition.start <= trip.endDate && edition.end >= trip.startDate;
}

/**
 * Día del viaje (desde 0, como en el dominio de `trip`) en que conviene agregar la fiesta: el de su
 * inicio, o el primero del viaje si la fiesta ya había empezado. `null` si no se cruzan.
 */
export function suggestedTripDay(edition: EditionDates, trip: DateRange): number | null {
  if (!overlapsTrip(edition, trip)) return null;
  const first = edition.start > trip.startDate ? edition.start : trip.startDate;
  return daysBetween(trip.startDate, first);
}

/** La edición de menor inicio que no ha terminado (`today` en hora de Colombia). */
export function nextEdition<T extends Pick<PublicEdition, 'festival' | 'start' | 'end'>>(
  editions: readonly T[],
  festival: string,
  today: string,
): T | null {
  let next: T | null = null;
  for (const edition of editions) {
    if (edition.festival !== festival || edition.end < today) continue;
    if (!next || edition.start < next.start) next = edition;
  }
  return next;
}

/** Último día cubierto por los datos: el fin del mes de la edición que empieza más tarde. */
export function coverageEnd(editions: readonly EditionDates[]): string | null {
  if (editions.length === 0) return null;
  const latest = editions.reduce((max, edition) => (edition.start > max ? edition.start : max), '');
  const [year, month] = latest.split('-').map(Number) as [number, number];
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${latest.slice(0, 7)}-${String(lastDay).padStart(2, '0')}`;
}

/**
 * Pide las ediciones al contrato público y valida la respuesta. Falla con un error si la API no responde
 * 2xx o si la respuesta no cumple el contrato: quien llama decide el modo de respaldo.
 */
export async function fetchEditions(
  url: string,
  init: { signal?: AbortSignal; fetchImpl?: typeof fetch } = {},
): Promise<EditionsResponse> {
  const { signal, fetchImpl = fetch } = init;
  const response = await fetchImpl(url, { signal, headers: { accept: 'application/json' } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return editionsResponseSchema.parse(await response.json());
}
