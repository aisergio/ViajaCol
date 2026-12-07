// @vitest-environment node
import { REGION_SLUGS, getCards } from '@viajacol/content';
import { describe, expect, it } from 'vitest';
import { FEATURED_GUIDE, GUIDES } from '@/content/guides';
import type { Guide } from './schema';
import { featuredGuideSchema, guidesSchema } from './schema';
import {
  HIGHLIGHT_CATEGORIES,
  draftKindOf,
  getFeaturedGuide,
  getGuide,
  getGuideCards,
  getGuideRegions,
  validateGuides,
} from './guides';

describe('guía destacada del índice (demo de despliegue de la spec 015)', () => {
  it('cumple el esquema y apunta a una de las seis guías', () => {
    expect(featuredGuideSchema.safeParse(FEATURED_GUIDE).success).toBe(true);
    expect(getGuideRegions()).toContain(FEATURED_GUIDE.region);
  });

  it('trae la tarjeta de la guía y su nota en el idioma pedido', () => {
    const es = getFeaturedGuide('es');
    expect(es?.card).toMatchObject({ region: 'pacifica', href: '/guias/pacifica' });
    expect(es?.note).toBe(FEATURED_GUIDE.es);
    expect(getFeaturedGuide('en')?.note).toBe(FEATURED_GUIDE.en);
  });
});

describe('contenido de las guías (contracts/contenido-guias.md)', () => {
  it('cumple el esquema', () => {
    const result = guidesSchema.safeParse(GUIDES);
    expect(result.error?.issues ?? []).toEqual([]);
  });

  it('tiene una guía por región, en el orden del catálogo', () => {
    expect(GUIDES.map((guide) => guide.region)).toEqual([...REGION_SLUGS]);
    expect(getGuideRegions()).toEqual([...REGION_SLUGS]);
  });

  it('todas las referencias existen y son de la región de su guía (SC-002)', () => {
    expect(validateGuides(GUIDES)).toEqual([]);
  });

  it('destaca fiestas cuando la región las tiene en el catálogo', () => {
    for (const guide of GUIDES) {
      const regionHasFestivals = getCards('fiestas', 'es').some((c) => c.region === guide.region);
      expect(guide.highlights.fiestas.length > 0, guide.region).toBe(regionHasFestivals);
    }
  });
});

describe('validateGuides', () => {
  const base = GUIDES.find((guide) => guide.region === 'pacifica') as Guide;
  const withHighlights = (highlights: Partial<Guide['highlights']>): Guide => ({
    ...base,
    highlights: { ...base.highlights, ...highlights },
  });

  it('detecta una ficha que no existe', () => {
    const problems = validateGuides([withHighlights({ platos: ['plato-inventado'] })]);
    expect(problems).toEqual(['pacifica: platos/plato-inventado no existe en el catálogo']);
  });

  it('detecta una ficha de otra región', () => {
    const problems = validateGuides([
      withHighlights({ sitios: ['nuqui', 'parque-utria', 'monserrate'] }),
    ]);
    expect(problems).toEqual(['pacifica: sitios/monserrate es de la región andina']);
  });

  it('detecta referencias repetidas y guías repetidas', () => {
    const repeated = withHighlights({ sitios: ['nuqui', 'nuqui', 'parque-utria'] });
    const problems = validateGuides([repeated, base]);
    expect(problems).toContain('pacifica: sitios/nuqui está repetida');
    expect(problems).toContain('pacifica: hay más de una guía para la región');
  });
});

describe('guías resueltas para las páginas', () => {
  it('resuelve una guía con su perfil, sus textos y sus fichas en orden', () => {
    const guide = getGuide('caribe', 'es');
    expect(guide?.name).toBe('Caribe');
    expect(guide?.departments).toContain('La Guajira');
    expect(guide?.photo).not.toBeNull();
    expect(guide?.text.tips.length).toBeGreaterThanOrEqual(3);
    const sitios = guide?.highlights.find((group) => group.category === 'sitios');
    expect(sitios?.kind).toBe('sitio');
    expect(sitios?.cards.map((card) => card.slug)).toEqual(
      GUIDES.find((item) => item.region === 'caribe')?.highlights.sitios,
    );
  });

  it('usa el idioma pedido para el perfil y las fichas', () => {
    const guide = getGuide('caribe', 'en');
    expect(guide?.name).toBe('Caribbean');
    expect(guide?.text).toEqual(GUIDES.find((item) => item.region === 'caribe')?.en);
  });

  it('omite el grupo de fiestas cuando la región no tiene (Insular)', () => {
    const guide = getGuide('insular', 'es');
    expect(guide?.highlights.map((group) => group.category)).toEqual([
      'sitios',
      'platos',
      'experiencias',
    ]);
  });

  it('devuelve null para una región desconocida', () => {
    expect(getGuide('atlantida', 'es')).toBeNull();
  });

  it('da las seis tarjetas del índice con su enlace', () => {
    const cards = getGuideCards('es');
    expect(cards).toHaveLength(6);
    expect(cards[0]).toMatchObject({ region: 'caribe', name: 'Caribe', href: '/guias/caribe' });
    expect(cards.every((card) => card.summary.length > 0)).toBe(true);
  });

  it('traduce cada categoría al tipo de «Agregar a Mi viaje»', () => {
    expect(HIGHLIGHT_CATEGORIES.map(draftKindOf)).toEqual([
      'sitio',
      'plato',
      'experiencia',
      'fiesta',
    ]);
  });
});
