import type { AssistantCardKind } from '@viajacol/contracts/asistente';
import { CATEGORY_TO_KIND, type CatalogCategory } from '@viajacol/contracts/mi-viaje';
import { type PublicEdition, nextEdition, overlapsTrip } from '@viajacol/contracts/fiestas';
import { type CardItem, getCards, getRegionName } from '@viajacol/content';
import { REGION_SLUGS, type RegionSlug } from '@viajacol/content/constants';

/**
 * Candidatos del catálogo para una pregunta (spec 012, research D-04). El modelo solo ve esta lista numerada
 * y cita `[n]`; el servidor convierte las citas en tarjetas. Así ninguna tarjeta sale de algo inventado.
 */
export type Locale = 'es' | 'en';

export interface Candidate {
  n: number;
  kind: AssistantCardKind;
  slug: string;
  name: string;
  region: string;
  summary: string;
  when: string | null;
  href: string;
  addable: boolean;
  window: { start: string; end: string } | null;
}

/** Fechas y regiones del viaje principal de quien tiene sesión (US2). */
export interface TripHint {
  regions: readonly RegionSlug[];
  startDate: string;
  endDate: string;
}

export interface CandidateInput {
  locale: Locale;
  /** Últimos mensajes de la persona, del más reciente al más antiguo. */
  texts: readonly string[];
  /** Hoy en Colombia (AAAA-MM-DD), para la próxima edición de cada fiesta. */
  today: string;
  editions?: readonly PublicEdition[] | null;
  trip?: TripHint | null;
}

export const MAX_CANDIDATES = 14;
const MAX_PER_CATEGORY = 4;
const MAX_GUIDES = 2;
const SUMMARY_CHARS = 160;
const CATEGORIES: readonly CatalogCategory[] = ['sitios', 'fiestas', 'platos', 'experiencias'];

export const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

const REGION_ALIASES: Record<RegionSlug, readonly string[]> = {
  caribe: ['caribe', 'caribbean', 'cartagena', 'santa marta', 'barranquilla', 'guajira', 'costa'],
  andina: ['andina', 'andean', 'andes', 'eje cafetero', 'coffee', 'bogota', 'medellin', 'boyaca'],
  pacifica: ['pacifica', 'pacifico', 'pacific', 'choco', 'quibdo', 'nuqui', 'buenaventura'],
  orinoquia: ['orinoquia', 'llanos', 'llanero', 'plains', 'meta', 'casanare'],
  amazonia: ['amazonia', 'amazonas', 'amazon', 'leticia'],
  insular: ['insular', 'san andres', 'providencia', 'islands', 'islas'],
};

const MONTHS: readonly (readonly string[])[] = [
  ['enero', 'january'],
  ['febrero', 'february'],
  ['marzo', 'march'],
  ['abril', 'april'],
  ['mayo', 'may'],
  ['junio', 'june'],
  ['julio', 'july'],
  ['agosto', 'august'],
  ['septiembre', 'setiembre', 'september'],
  ['octubre', 'october'],
  ['noviembre', 'november'],
  ['diciembre', 'december'],
];

const STOPWORDS = new Set(
  'que cual cuales como donde cuando para por con los las del una uno unos unas hay the and for with what which where when how are there some que ideas dias days quiero want puedo can mas more muy very sobre about este esta esto from your tus mis'.split(
    ' ',
  ),
);

const hasWord = (haystack: string, word: string) =>
  new RegExp(`(^|[^a-z0-9])${word.replace(/\s+/g, '\\s+')}($|[^a-z0-9])`).test(haystack);

export function detectRegions(text: string): RegionSlug[] {
  const normalized = normalize(text);
  return REGION_SLUGS.filter((region) =>
    REGION_ALIASES[region].some((alias) => hasWord(normalized, alias)),
  );
}

export function detectMonths(text: string): number[] {
  const normalized = normalize(text);
  return MONTHS.flatMap((names, index) =>
    names.some((name) => hasWord(normalized, name)) ? [index + 1] : [],
  );
}

/** Palabras que piden un tipo de ficha: una pregunta por platos pone los platos primero. */
const CATEGORY_HINTS: Record<CatalogCategory, readonly string[]> = {
  sitios: [
    'sitio',
    'sitios',
    'lugar',
    'lugares',
    'visitar',
    'conocer',
    'place',
    'places',
    'visit',
    'see',
  ],
  fiestas: [
    'fiesta',
    'fiestas',
    'festival',
    'festivales',
    'festivals',
    'carnaval',
    'carnival',
    'feria',
  ],
  platos: ['plato', 'platos', 'comida', 'comer', 'gastronomia', 'dish', 'dishes', 'food', 'eat'],
  experiencias: [
    'experiencia',
    'experiencias',
    'actividad',
    'actividades',
    'hacer',
    'experience',
    'experiences',
    'activities',
  ],
};

export function detectCategories(text: string): CatalogCategory[] {
  const normalized = normalize(text);
  return CATEGORIES.filter((category) =>
    CATEGORY_HINTS[category].some((hint) => hasWord(normalized, hint)),
  );
}

const tokensOf = (text: string) =>
  normalize(text)
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 4 && !STOPWORDS.has(token));

const monthName = (month: number, locale: Locale) =>
  new Intl.DateTimeFormat(locale === 'es' ? 'es-CO' : 'en-US', {
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(2026, month - 1, 1)));

function hrefOf(locale: Locale, path: string) {
  return locale === 'en' ? `/ViajaCol/en${path}` : `/ViajaCol${path}`;
}

function scoreCard(
  card: CardItem,
  tokens: readonly string[],
  regions: readonly RegionSlug[],
  months: readonly number[],
  trip: TripHint | null | undefined,
  tripFestival: boolean,
  categories: readonly CatalogCategory[],
): number {
  const name = normalize(card.name);
  const rest = normalize(`${card.regionName ?? ''} ${card.place ?? ''} ${card.summary}`);
  let score = 0;
  for (const token of tokens) {
    if (name.includes(token)) score += 3;
    else if (rest.includes(token)) score += 1;
  }
  if (card.region && regions.includes(card.region)) score += 4;
  if (card.months && months.some((month) => card.months?.includes(month))) score += 4;
  if (card.region && trip?.regions.includes(card.region)) score += 2;
  if (tripFestival) score += 3;
  if (score > 0 && categories.includes(card.category as CatalogCategory)) score += 5;
  return score;
}

/**
 * Elige hasta 14 candidatos: las fichas con mejor puntaje (máximo 4 por categoría) y las guías de las regiones
 * nombradas. Si la pregunta no apunta a nada, da una muestra variada para que el modelo pueda orientar.
 */
export function selectCandidates(input: CandidateInput): Candidate[] {
  const text = input.texts.slice(0, 2).join(' \n ');
  const regions = detectRegions(text);
  const months = detectMonths(text);
  const tokens = tokensOf(text);
  const categories = detectCategories(text);
  const editions = input.editions ?? [];

  type Scored = { card: CardItem; score: number; window: Candidate['window'] };
  const picked: Scored[] = [];
  for (const category of CATEGORIES) {
    const scored = getCards(category, input.locale).map((card): Scored => {
      let window: Candidate['window'] = null;
      let tripFestival = false;
      if (category === 'fiestas') {
        const tripEdition = input.trip
          ? editions.find(
              (edition) =>
                edition.festival === card.slug &&
                overlapsTrip(edition, {
                  startDate: input.trip!.startDate,
                  endDate: input.trip!.endDate,
                }),
            )
          : undefined;
        const edition = tripEdition ?? nextEdition(editions, card.slug, input.today);
        if (edition) window = { start: edition.start, end: edition.end };
        tripFestival = Boolean(tripEdition);
      }
      return {
        card,
        window,
        score: scoreCard(card, tokens, regions, months, input.trip, tripFestival, categories),
      };
    });
    picked.push(
      ...scored
        .filter((item) => item.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, MAX_PER_CATEGORY),
    );
  }

  let chosen = picked.sort((a, b) => b.score - a.score);
  if (chosen.length === 0) {
    chosen = CATEGORIES.flatMap((category) =>
      getCards(category, input.locale)
        .slice(0, 2)
        .map((card) => ({ card, score: 0, window: null })),
    );
  }

  const guideRegions = (regions.length > 0 ? regions : (input.trip?.regions ?? [])).slice(
    0,
    MAX_GUIDES,
  );
  const guides: Omit<Candidate, 'n'>[] = guideRegions.map((region) => {
    const regionName = getRegionName(region, input.locale);
    return {
      kind: 'guia',
      slug: region,
      name:
        input.locale === 'es' ? `Guía de la región ${regionName}` : `${regionName} region guide`,
      region: regionName,
      summary:
        input.locale === 'es'
          ? `Cuándo ir, cómo llegar, consejos y lo mejor de la región ${regionName}.`
          : `When to go, how to get there, tips and the best of the ${regionName} region.`,
      when: null,
      href: hrefOf(input.locale, `/guias/${region}`),
      addable: false,
      window: null,
    };
  });

  const items: Omit<Candidate, 'n'>[] = chosen.map(({ card, window }) => {
    const kind = CATEGORY_TO_KIND[card.category as CatalogCategory];
    const when = window
      ? `${window.start} – ${window.end}`
      : card.months?.length
        ? card.months.map((month) => monthName(month, input.locale)).join(', ')
        : null;
    return {
      kind,
      slug: card.slug,
      name: card.name,
      region: card.regionName ?? '',
      summary:
        card.summary.length > SUMMARY_CHARS
          ? `${card.summary.slice(0, SUMMARY_CHARS - 1).trimEnd()}…`
          : card.summary,
      when,
      href: hrefOf(input.locale, `/${card.category}/${card.slug}`),
      addable: true,
      window,
    };
  });

  return [...items.slice(0, MAX_CANDIDATES - guides.length), ...guides].map((candidate, index) => ({
    ...candidate,
    n: index + 1,
  }));
}
