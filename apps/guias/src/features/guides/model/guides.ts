import {
  getCards,
  getDetail,
  type CardItem,
  type Locale,
  type Photo,
  type RegionSlug,
} from '@viajacol/content';
import type { DraftKind } from '@viajacol/catalog/features/trip-draft/model/draftStore';
import { FEATURED_GUIDE, GUIDES } from '@/content/guides';
import type { Guide, GuideText, Highlights } from './schema';

/**
 * Modelo de la zona guías (spec 015, data-model.md): funciones puras que unen el texto propio de cada guía
 * con el catálogo compartido. Las páginas las llaman en el servidor al compilar; no hay estado que cambie.
 */
export const HIGHLIGHT_CATEGORIES = ['sitios', 'platos', 'experiencias', 'fiestas'] as const;
export type HighlightCategory = (typeof HIGHLIGHT_CATEGORIES)[number];

const DRAFT_KIND: Record<HighlightCategory, DraftKind> = {
  sitios: 'sitio',
  platos: 'plato',
  experiencias: 'experiencia',
  fiestas: 'fiesta',
};

/** Tipo de elemento de «Agregar a Mi viaje» para cada categoría destacada. */
export function draftKindOf(category: HighlightCategory): DraftKind {
  return DRAFT_KIND[category];
}

export type HighlightGroup = { category: HighlightCategory; kind: DraftKind; cards: CardItem[] };

/** Lo que pinta la página de una guía (data-model.md, ResolvedGuide). */
export type ResolvedGuide = {
  region: RegionSlug;
  name: string;
  summary: string;
  photo: Photo | null;
  departments: string[];
  text: GuideText;
  highlights: HighlightGroup[];
};

/** Tarjeta del índice de guías. */
export type GuideCard = {
  region: RegionSlug;
  name: string;
  summary: string;
  photo: Photo | null;
  href: `/guias/${RegionSlug}`;
};

export function getGuideRegions(): RegionSlug[] {
  return GUIDES.map((guide) => guide.region);
}

/**
 * Problemas de las referencias al catálogo (vacío si todo está bien): cada ficha debe existir, ser de la
 * región de su guía y no repetirse; cada región tiene una sola guía (SC-002).
 */
export function validateGuides(guides: readonly Guide[]): string[] {
  const problems: string[] = [];
  const seen = new Set<RegionSlug>();
  for (const guide of guides) {
    if (seen.has(guide.region))
      problems.push(`${guide.region}: hay más de una guía para la región`);
    seen.add(guide.region);
    for (const category of HIGHLIGHT_CATEGORIES) {
      const cards = getCards(category, 'es');
      const repeated = new Set<string>();
      for (const slug of guide.highlights[category]) {
        if (repeated.has(slug)) problems.push(`${guide.region}: ${category}/${slug} está repetida`);
        repeated.add(slug);
        const card = cards.find((item) => item.slug === slug);
        if (!card) problems.push(`${guide.region}: ${category}/${slug} no existe en el catálogo`);
        else if (card.region !== guide.region)
          problems.push(`${guide.region}: ${category}/${slug} es de la región ${card.region}`);
      }
    }
  }
  return problems;
}

function resolveHighlights(highlights: Highlights, locale: Locale): HighlightGroup[] {
  return HIGHLIGHT_CATEGORIES.map((category) => {
    const cards = getCards(category, locale);
    return {
      category,
      kind: draftKindOf(category),
      cards: highlights[category]
        .map((slug) => cards.find((card) => card.slug === slug))
        .filter((card): card is CardItem => card !== undefined),
    };
  }).filter((group) => group.cards.length > 0);
}

/** Guía de una región en un idioma, o `null` si la región no tiene guía (la página responde 404). */
export function getGuide(region: string, locale: Locale): ResolvedGuide | null {
  const guide = GUIDES.find((item) => item.region === region);
  const profile = guide ? getDetail('regiones', guide.region, locale) : null;
  if (!guide || !profile) return null;
  return {
    region: guide.region,
    name: profile.name,
    summary: profile.summary,
    photo: profile.photo,
    departments: profile.departments,
    text: guide[locale],
    highlights: resolveHighlights(guide.highlights, locale),
  };
}

/** Las seis tarjetas del índice, en el orden de las regiones del catálogo. */
export function getGuideCards(locale: Locale): GuideCard[] {
  return GUIDES.flatMap((guide) => {
    const profile = getDetail('regiones', guide.region, locale);
    if (!profile) return [];
    return [
      {
        region: guide.region,
        name: profile.name,
        summary: profile.summary,
        photo: profile.photo,
        href: `/guias/${guide.region}` as const,
      },
    ];
  });
}

/** Aviso «Guía destacada» del índice: la tarjeta de la guía y su nota en el idioma pedido (spec 015 D-11). */
export function getFeaturedGuide(locale: Locale): { card: GuideCard; note: string } | null {
  const card = getGuideCards(locale).find((item) => item.region === FEATURED_GUIDE.region);
  return card ? { card, note: FEATURED_GUIDE[locale] } : null;
}
