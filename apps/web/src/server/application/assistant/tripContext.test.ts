import { beforeEach, describe, expect, it } from 'vitest';
import { getCards } from '@viajacol/content';
import type { Trip, TripItem } from '@/domain/trip';
import { buildTripContext, resetTripContextCache } from './tripContext';

const site = getCards('sitios', 'es').find((card) => card.region === 'pacifica')!;
const dish = getCards('platos', 'es').find((card) => card.region === 'caribe')!;

const item = (overrides: Partial<TripItem>): TripItem => ({
  id: 'i',
  kind: 'sitio',
  slug: site.slug,
  title: site.name,
  text: null,
  day: null,
  order: 0,
  cost: null,
  ...overrides,
});

const trip = (overrides: Partial<Trip>): Trip => ({
  sub: 'sub-privado',
  tripId: 't',
  name: 'Viaje',
  startDate: '2027-09-25',
  endDate: '2027-10-02',
  travelers: 2,
  budget: 0,
  items: [],
  version: 1,
  shareId: null,
  migrationId: null,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
  ...overrides,
});

describe('buildTripContext', () => {
  beforeEach(() => resetTripContextCache());

  it('resume el viaje con sus regiones y elementos, sin datos de la cuenta', () => {
    const context = buildTripContext(
      [
        trip({
          name: 'Pacífico',
          items: [
            item({}),
            item({ id: 'n', kind: 'nota', slug: null, title: 'Llevar repelente', text: 'x' }),
          ],
        }),
      ],
      '2026-12-07',
      'es',
    );
    expect(context.prompt).toEqual([
      {
        name: 'Pacífico',
        start: '2027-09-25',
        end: '2027-10-02',
        regions: ['Pacífica'],
        items: [site.name],
      },
    ]);
    expect(context.hint).toEqual({
      regions: ['pacifica'],
      startDate: '2027-09-25',
      endDate: '2027-10-02',
    });
    expect(JSON.stringify(context)).not.toContain('sub-privado');
  });

  it('pone primero los viajes que no han terminado y toma como máximo 3', () => {
    const context = buildTripContext(
      [
        trip({ tripId: 'a', name: 'Pasado', startDate: '2025-01-01', endDate: '2025-01-05' }),
        trip({ tripId: 'b', name: 'Lejano', startDate: '2028-01-01', endDate: '2028-01-05' }),
        trip({ tripId: 'c', name: 'Próximo', startDate: '2027-02-01', endDate: '2027-02-05' }),
        trip({ tripId: 'd', name: 'Otro pasado', startDate: '2024-01-01', endDate: '2024-01-03' }),
      ],
      '2026-12-07',
      'en',
    );
    expect(context.prompt.map((summary) => summary.name)).toEqual(['Próximo', 'Lejano', 'Pasado']);
    expect(context.hint?.startDate).toBe('2027-02-01');
  });

  it('limita los elementos a 10 y usa los nombres de región en el idioma', () => {
    const items = Array.from({ length: 12 }, (_, i) =>
      item({ id: `p${i}`, kind: 'plato', slug: dish.slug, title: `${dish.name} ${i}` }),
    );
    const context = buildTripContext([trip({ items })], '2026-12-07', 'en');
    expect(context.prompt[0]?.items).toHaveLength(10);
    expect(context.prompt[0]?.regions).toEqual(['Caribbean']);
  });

  it('sin viajes vigentes no hay pista de fechas', () => {
    const context = buildTripContext(
      [trip({ startDate: '2025-01-01', endDate: '2025-01-05' })],
      '2026-12-07',
      'es',
    );
    expect(context.hint).toBeNull();
    expect(buildTripContext([], '2026-12-07', 'es')).toEqual({ prompt: [], hint: null });
  });

  it('ignora fichas que ya no están en el catálogo', () => {
    const context = buildTripContext(
      [trip({ items: [item({ slug: 'ya-no-existe' })] })],
      '2026-12-07',
      'es',
    );
    expect(context.prompt[0]?.regions).toEqual([]);
  });
});
