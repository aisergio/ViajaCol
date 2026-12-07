import { REGION_SLUGS } from '@viajacol/content/constants';
import { z } from 'zod';

/**
 * Esquema del contenido propio de las guías (spec 015, data-model.md y contracts/contenido-guias.md). Los
 * textos son del equipo de guías; las fichas destacadas se referencian por slug y se validan contra el
 * catálogo compartido en `guides.ts` (validateGuides).
 */
const paragraph = z.string().trim().min(40).max(600);
const tip = z.string().trim().min(20).max(240);
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'slug del catálogo en minúsculas');

/** Texto de una guía en un idioma (data-model.md, GuideText). */
export const guideTextSchema = z.strictObject({
  intro: z.array(paragraph).min(1).max(3),
  whenToGo: z.array(paragraph).min(1).max(3),
  gettingThere: z.array(paragraph).min(1).max(3),
  tips: z.array(tip).min(3).max(5),
});

/** Fichas destacadas por categoría (data-model.md, Guide.highlights). */
export const highlightsSchema = z.strictObject({
  sitios: z.array(slug).min(3).max(6),
  platos: z.array(slug).min(1).max(3),
  experiencias: z.array(slug).min(1).max(3),
  fiestas: z.array(slug).max(3),
});

/** Guía regional (data-model.md, Guide): los dos idiomas son obligatorios (constitución IV). */
export const guideSchema = z
  .strictObject({
    region: z.enum(REGION_SLUGS),
    es: guideTextSchema,
    en: guideTextSchema,
    highlights: highlightsSchema,
  })
  .refine((guide) => guide.es.tips.length === guide.en.tips.length, {
    message: 'los dos idiomas tienen la misma cantidad de consejos',
    path: ['en', 'tips'],
  });

export const guidesSchema = z.array(guideSchema).length(REGION_SLUGS.length);

/** Aviso «Guía destacada» del índice (demo de despliegue independiente, spec 015 D-11). */
export const featuredGuideSchema = z.strictObject({
  region: z.enum(REGION_SLUGS),
  es: tip,
  en: tip,
});

export type FeaturedGuide = z.infer<typeof featuredGuideSchema>;

export type GuideText = z.infer<typeof guideTextSchema>;
export type Highlights = z.infer<typeof highlightsSchema>;
export type Guide = z.infer<typeof guideSchema>;
