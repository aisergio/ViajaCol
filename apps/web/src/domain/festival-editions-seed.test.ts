// @vitest-environment node
import { readFileSync } from 'node:fs';
import { getCards } from '@viajacol/content';
import { describe, expect, it } from 'vitest';
import { festivalEditionSchema, nextEdition } from '@viajacol/contracts/fiestas';

/**
 * La semilla de la tabla de ediciones (spec 005, T005; research D-02 y D-10). Terraform la carga tal
 * cual, así que esta prueba es la revisión de datos antes de cada `apply`.
 */
const seed: unknown = JSON.parse(
  readFileSync(
    new URL('../../../../infra/live/seeds/festival-editions.json', import.meta.url),
    'utf8',
  ),
);

/** El rango acordado: de diciembre de 2026 a diciembre de 2027 (Clarifications de la spec). */
const RANGE = { from: '2026-11-29', to: '2027-12-31' };
const FIRST_PUBLISHED_DAY = '2026-12-01';

const editions = festivalEditionSchema.array().parse(seed);
const festivals = getCards('fiestas', 'es');

describe('semilla de ediciones', () => {
  it('cada fila cumple el esquema', () => {
    expect(editions.length).toBeGreaterThanOrEqual(festivals.length);
  });

  it('solo nombra fiestas del catálogo', () => {
    const slugs = new Set(festivals.map((card) => card.slug));
    expect(editions.filter((edition) => !slugs.has(edition.festival))).toEqual([]);
  });

  it('no repite una edición (la clave de la tabla es fiesta + inicio)', () => {
    const keys = editions.map((edition) => `${edition.festival}/${edition.start}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('todas las fechas están dentro del rango acordado', () => {
    expect(
      editions.filter((edition) => edition.start < RANGE.from || edition.start > RANGE.to),
    ).toEqual([]);
  });

  it('cada fiesta del catálogo tiene una próxima edición al publicar (SC-003)', () => {
    const missing = festivals
      .filter((card) => !nextEdition(editions, card.slug, FIRST_PUBLISHED_DAY))
      .map((card) => card.slug);
    expect(missing).toEqual([]);
  });

  it('cada edición cae en alguno de los meses que el catálogo le da a su fiesta', () => {
    const months = new Map(festivals.map((card) => [card.slug, card.months ?? []]));
    const outside = editions.filter((edition) => {
      const festivalMonths = months.get(edition.festival) ?? [];
      const startMonth = Number(edition.start.slice(5, 7));
      const endMonth = Number(edition.end.slice(5, 7));
      return !festivalMonths.includes(startMonth) && !festivalMonths.includes(endMonth);
    });
    expect(outside.map((edition) => `${edition.festival} ${edition.start}`)).toEqual([]);
  });
});
