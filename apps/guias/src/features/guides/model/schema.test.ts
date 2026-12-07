// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { guideSchema, guideTextSchema, guidesSchema } from './schema';

// Límites de data-model.md (GuideText y Guide). El contenido real se valida en guides.test.ts.
const paragraph =
  'Un párrafo de prueba con suficientes caracteres para cumplir el mínimo del esquema.';
const tip = 'Un consejo práctico de prueba.';
const text = {
  intro: [paragraph],
  whenToGo: [paragraph],
  gettingThere: [paragraph],
  tips: [tip, tip, tip],
};
const highlights = {
  sitios: ['a', 'b', 'c'],
  platos: ['d'],
  experiencias: ['e'],
  fiestas: [],
};
const guide = { region: 'insular', es: text, en: text, highlights };

describe('esquema de una guía (data-model.md)', () => {
  it('acepta una guía mínima válida', () => {
    expect(guideSchema.safeParse(guide).success).toBe(true);
  });

  it('exige los dos idiomas', () => {
    expect(guideSchema.safeParse({ ...guide, en: undefined }).success).toBe(false);
  });

  it('solo acepta las seis regiones del catálogo', () => {
    expect(guideSchema.safeParse({ ...guide, region: 'atlantida' }).success).toBe(false);
  });

  it.each([
    ['intro', []],
    ['intro', [paragraph, paragraph, paragraph, paragraph]],
    ['whenToGo', ['corto']],
    ['gettingThere', ['x'.repeat(601)]],
    ['tips', [tip, tip]],
    ['tips', [tip, tip, tip, tip, tip, tip]],
    ['tips', ['corto', tip, tip]],
  ])('rechaza GuideText.%s fuera de sus límites', (field, value) => {
    expect(guideTextSchema.safeParse({ ...text, [field]: value }).success).toBe(false);
  });

  it.each([
    ['sitios', ['a', 'b']],
    ['sitios', ['a', 'b', 'c', 'd', 'e', 'f', 'g']],
    ['platos', []],
    ['platos', ['a', 'b', 'c', 'd']],
    ['experiencias', []],
    ['fiestas', ['a', 'b', 'c', 'd']],
    ['sitios', ['Con Mayúsculas', 'b', 'c']],
  ])('rechaza Guide.highlights.%s fuera de sus límites', (category, value) => {
    const result = guideSchema.safeParse({
      ...guide,
      highlights: { ...highlights, [category]: value },
    });
    expect(result.success).toBe(false);
  });

  it('exige la misma cantidad de consejos en los dos idiomas', () => {
    const en = { ...text, tips: [tip, tip, tip, tip] };
    expect(guideSchema.safeParse({ ...guide, en }).success).toBe(false);
  });

  it('no acepta campos que no están en el modelo', () => {
    expect(guideSchema.safeParse({ ...guide, prices: [] }).success).toBe(false);
  });

  it('la lista tiene exactamente seis guías', () => {
    expect(guidesSchema.safeParse([guide]).success).toBe(false);
  });
});
