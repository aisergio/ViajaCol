import { describe, expect, it } from 'vitest';
import {
  type FestivalEdition,
  fetchEditions,
  coverageEnd,
  festivalEditionSchema,
  nextEdition,
  overlapsTrip,
  suggestedTripDay,
  toPublicEdition,
} from './fiestas';

const confirmed: FestivalEdition = {
  festival: 'carnaval-de-barranquilla',
  start: '2027-02-06',
  end: '2027-02-09',
  status: 'confirmed',
  source: 'https://example.org/carnaval-2027',
  rule: null,
  note: null,
};

const estimated: FestivalEdition = {
  ...confirmed,
  festival: 'feria-de-cali',
  start: '2027-12-25',
  end: '2027-12-30',
  status: 'estimated',
  rule: 'Del 25 al 30 de diciembre, como cada año.',
};

describe('festivalEditionSchema', () => {
  it('acepta una edición confirmada y una estimada con su regla', () => {
    expect(festivalEditionSchema.safeParse(confirmed).success).toBe(true);
    expect(festivalEditionSchema.safeParse(estimated).success).toBe(true);
  });

  it('acepta una edición de un solo día y sin campos opcionales', () => {
    const { festival, start, status, source } = confirmed;
    expect(
      festivalEditionSchema.safeParse({ festival, start, end: start, status, source }).success,
    ).toBe(true);
  });

  it.each([
    ['el fin antes del inicio', { end: '2027-02-05' }],
    ['más de 45 días', { end: '2027-03-30' }],
    ['una fuente sin https', { source: 'http://example.org/carnaval' }],
    ['un slug inválido', { festival: 'Carnaval de Barranquilla' }],
    ['una fecha inexistente', { start: '2027-02-30' }],
    ['una regla en una confirmada', { rule: 'Cuatro días antes del Miércoles de Ceniza.' }],
    ['una nota en un solo idioma', { note: { es: 'Edición 60.' } }],
  ])('rechaza %s', (_case, change) => {
    expect(festivalEditionSchema.safeParse({ ...confirmed, ...change }).success).toBe(false);
  });

  it('rechaza una estimada sin regla', () => {
    expect(festivalEditionSchema.safeParse({ ...estimated, rule: null }).success).toBe(false);
  });
});

describe('toPublicEdition', () => {
  it('quita la regla, que es documentación interna, y normaliza la nota', () => {
    expect(toPublicEdition({ ...estimated, note: undefined })).toEqual({
      festival: 'feria-de-cali',
      start: '2027-12-25',
      end: '2027-12-30',
      status: 'estimated',
      source: 'https://example.org/carnaval-2027',
      note: null,
    });
  });
});

describe('overlapsTrip', () => {
  it.each([
    ['dentro del viaje', '2027-02-01', '2027-02-15', true],
    ['el viaje termina el día que empieza la fiesta', '2027-02-01', '2027-02-06', true],
    ['el viaje empieza el último día de la fiesta', '2027-02-09', '2027-02-12', true],
    ['el viaje termina un día antes', '2027-02-01', '2027-02-05', false],
    ['el viaje empieza un día después', '2027-02-10', '2027-02-12', false],
  ])('%s', (_case, startDate, endDate, expected) => {
    expect(overlapsTrip(confirmed, { startDate, endDate })).toBe(expected);
  });
});

describe('suggestedTripDay', () => {
  it('es el día en que empieza la fiesta, contado desde 0', () => {
    expect(suggestedTripDay(confirmed, { startDate: '2027-02-05', endDate: '2027-02-12' })).toBe(1);
  });

  it('es el primer día del viaje si la fiesta empezó antes', () => {
    expect(suggestedTripDay(confirmed, { startDate: '2027-02-08', endDate: '2027-02-12' })).toBe(0);
  });

  it('no hay día si no se cruzan', () => {
    expect(
      suggestedTripDay(confirmed, { startDate: '2027-03-01', endDate: '2027-03-05' }),
    ).toBeNull();
  });
});

describe('nextEdition', () => {
  const editions = [estimated, confirmed, { ...estimated, start: '2026-12-25', end: '2026-12-30' }];

  it('es la de menor inicio que no ha terminado', () => {
    expect(nextEdition(editions, 'feria-de-cali', '2026-12-01')?.start).toBe('2026-12-25');
    expect(nextEdition(editions, 'feria-de-cali', '2026-12-31')?.start).toBe('2027-12-25');
  });

  it('incluye la edición en curso, también el día en que termina', () => {
    expect(nextEdition(editions, 'feria-de-cali', '2026-12-30')?.start).toBe('2026-12-25');
  });

  it('es null si la fiesta no tiene ediciones por venir', () => {
    expect(nextEdition(editions, 'carnaval-de-barranquilla', '2027-02-10')).toBeNull();
    expect(nextEdition(editions, 'festival-sin-fecha', '2026-12-01')).toBeNull();
  });
});

describe('coverageEnd', () => {
  it('es el último día del mes de la edición que empieza más tarde', () => {
    expect(coverageEnd([confirmed, estimated])).toBe('2027-12-31');
    expect(coverageEnd([confirmed])).toBe('2027-02-28');
    expect(coverageEnd([{ ...confirmed, start: '2028-02-01', end: '2028-02-02' }])).toBe(
      '2028-02-29',
    );
  });

  it('es null sin ediciones', () => {
    expect(coverageEnd([])).toBeNull();
  });
});

describe('fetchEditions (contrato fiestas v1)', () => {
  const valid = { coverageEnd: '2027-12-31', editions: [] };
  const respond = (status: number, body: unknown) =>
    (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

  it('devuelve la respuesta validada', async () => {
    await expect(fetchEditions('/x', { fetchImpl: respond(200, valid) })).resolves.toEqual(valid);
  });

  it('falla si la API no responde 2xx', async () => {
    await expect(fetchEditions('/x', { fetchImpl: respond(503, {}) })).rejects.toThrow('HTTP 503');
  });

  it('falla si la respuesta no cumple el contrato', async () => {
    await expect(
      fetchEditions('/x', { fetchImpl: respond(200, { editions: 'no' }) }),
    ).rejects.toThrow();
  });
});
