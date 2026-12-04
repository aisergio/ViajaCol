import { describe, expect, it } from 'vitest';
import {
  CATALOG_KINDS,
  CATEGORY_TO_KIND,
  KIND_TO_CATEGORY,
  TRIP_API_ERROR_STATUS,
  addItemRequestSchema,
  tripApiErrorSchema,
  tripItemsApi,
  tripListResponseSchema,
  tripDayDate,
  tripSummarySchema,
} from './mi-viaje';

const trip = {
  tripId: '3f0c2b9e-1111-4222-8333-944445555666',
  name: 'Caribe en enero',
  startDate: '2027-01-10',
  endDate: '2027-01-17',
  count: 4,
};

describe('contrato mi-viaje v1', () => {
  it('acepta el resumen de un viaje y la lista', () => {
    expect(tripSummarySchema.parse(trip)).toEqual(trip);
    expect(tripListResponseSchema.parse({ trips: [trip] }).trips).toHaveLength(1);
  });

  it('rechaza nombres largos, fechas inválidas y conteos negativos', () => {
    expect(tripSummarySchema.safeParse({ ...trip, name: 'x'.repeat(61) }).success).toBe(false);
    expect(tripSummarySchema.safeParse({ ...trip, startDate: '10/01/2027' }).success).toBe(false);
    expect(tripSummarySchema.safeParse({ ...trip, count: -1 }).success).toBe(false);
    expect(tripSummarySchema.safeParse({ ...trip, tripId: 'a/b' }).success).toBe(false);
  });

  it('acepta agregar con o sin día', () => {
    const base = { locale: 'es', kind: 'fiesta', slug: 'carnaval-de-barranquilla' } as const;
    expect(addItemRequestSchema.parse(base)).toEqual(base);
    expect(addItemRequestSchema.parse({ ...base, day: 2 }).day).toBe(2);
    expect(addItemRequestSchema.parse({ ...base, day: null }).day).toBeNull();
  });

  it('rechaza cuerpos que no cumplen el contrato', () => {
    const base = { locale: 'es', kind: 'fiesta', slug: 'carnaval' };
    for (const body of [
      { ...base, day: 30 },
      { ...base, locale: 'fr' },
      { ...base, kind: 'hotel' },
      { ...base, slug: 'Con Espacios' },
      { ...base, name: 'el nombre nunca viene del navegador' },
    ]) {
      expect(addItemRequestSchema.safeParse(body).success).toBe(false);
    }
  });

  it('asigna un código HTTP a cada error y valida el cuerpo de error', () => {
    expect(TRIP_API_ERROR_STATUS.origen).toBe(403);
    expect(TRIP_API_ERROR_STATUS['sin-sesion']).toBe(401);
    expect(TRIP_API_ERROR_STATUS.duplicado).toBe(409);
    expect(tripApiErrorSchema.safeParse({ error: 'limite' }).success).toBe(true);
    expect(tripApiErrorSchema.safeParse({ error: 'otro' }).success).toBe(false);
  });

  it('relaciona tipos y categorías en ambos sentidos', () => {
    for (const kind of CATALOG_KINDS) expect(CATEGORY_TO_KIND[KIND_TO_CATEGORY[kind]]).toBe(kind);
  });

  it('arma la ruta de los elementos de un viaje', () => {
    expect(tripItemsApi('abc-1')).toBe('/api/mi-viaje/viajes/abc-1/elementos');
  });
});

describe('tripDayDate', () => {
  it('suma días a la fecha de inicio, también al cambiar de mes', () => {
    expect(tripDayDate('2027-01-10', 0)).toBe('2027-01-10');
    expect(tripDayDate('2027-01-30', 3)).toBe('2027-02-02');
  });
});
