import { describe, expect, it } from 'vitest';
import type { Candidate } from './candidates';
import { citedCards } from './citations';

const candidate = (n: number, overrides: Partial<Candidate> = {}): Candidate => ({
  n,
  kind: 'sitio',
  slug: `sitio-${n}`,
  name: `Sitio ${n}`,
  region: 'Andina',
  summary: 'Resumen',
  when: null,
  href: `/ViajaCol/sitios/sitio-${n}`,
  addable: true,
  window: null,
  ...overrides,
});

const LIST = Array.from({ length: 8 }, (_, i) => candidate(i + 1));

describe('citedCards', () => {
  it('arma una tarjeta por cada cita válida, en el orden citado', () => {
    const cards = citedCards('Visita [3] y luego [1].', LIST);
    expect(cards.map((card) => card.slug)).toEqual(['sitio-3', 'sitio-1']);
    expect(cards[0]).toEqual({
      kind: 'sitio',
      slug: 'sitio-3',
      name: 'Sitio 3',
      region: 'Andina',
      href: '/ViajaCol/sitios/sitio-3',
      addable: true,
      window: null,
    });
  });

  it('ignora números fuera de la lista y citas repetidas', () => {
    expect(citedCards('[2] [2] [99] [0] [2]', LIST).map((card) => card.slug)).toEqual(['sitio-2']);
  });

  it('devuelve como máximo 4 tarjetas', () => {
    expect(citedCards('[1][2][3][4][5][6]', LIST)).toHaveLength(4);
  });

  it('sin citas no hay tarjetas', () => {
    expect(citedCards('No tengo esa información en el catálogo.', LIST)).toEqual([]);
  });

  it('conserva la ventana de las fiestas y marca las guías como no agregables', () => {
    const list = [
      candidate(1, {
        kind: 'fiesta',
        slug: 'san-pacho',
        window: { start: '2027-09-20', end: '2027-10-04' },
      }),
      candidate(2, { kind: 'guia', slug: 'pacifica', addable: false, region: '' }),
    ];
    const cards = citedCards('[1] y [2]', list);
    expect(cards[0]?.window).toEqual({ start: '2027-09-20', end: '2027-10-04' });
    expect(cards[1]).toMatchObject({ kind: 'guia', addable: false, region: '—' });
  });
});
