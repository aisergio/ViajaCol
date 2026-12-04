import { describe, expect, it } from 'vitest';
import type { EditionsResponse, PublicEdition } from '@viajacol/contracts/fiestas';
import { FESTIVALS_SHOWN, festivalsInDates } from './festivalsInDates';

const edition = (
  festival: string,
  start: string,
  end: string,
  status: PublicEdition['status'] = 'confirmed',
): PublicEdition => ({
  festival,
  start,
  end,
  status,
  source: `https://example.org/${festival}`,
  note: null,
});
const names = {
  'carnaval-de-barranquilla': { name: 'Carnaval de Barranquilla', place: 'Barranquilla' },
  'feria-de-cali': { name: 'Feria de Cali', place: 'Cali' },
  'festival-de-la-leyenda-vallenata': { name: 'Festival Vallenato', place: 'Valledupar' },
  'carnaval-de-negros-y-blancos': { name: 'Negros y Blancos', place: 'Pasto' },
  'fiesta-de-la-candelaria': { name: 'La Candelaria', place: null },
  'feria-de-las-flores': { name: 'Feria de las Flores', place: 'Medellín' },
};
const data = (editions: PublicEdition[], coverageEnd = '2027-12-31'): EditionsResponse => ({
  coverageEnd,
  editions,
});
const trip = { startDate: '2027-02-05', endDate: '2027-02-12' };

describe('festivalsInDates (spec 010, US2)', () => {
  it('trae las ediciones que se cruzan con el viaje, en orden de inicio y con su día', () => {
    const result = festivalsInDates(
      trip,
      data([
        edition('feria-de-las-flores', '2027-08-01', '2027-08-10'),
        edition('fiesta-de-la-candelaria', '2027-02-02', '2027-02-05', 'estimated'),
        edition('carnaval-de-barranquilla', '2027-02-06', '2027-02-09'),
      ]),
      names,
    );
    expect(result).toEqual({
      status: 'list',
      total: 2,
      festivals: [
        {
          slug: 'fiesta-de-la-candelaria',
          name: 'La Candelaria',
          place: null,
          start: '2027-02-02',
          end: '2027-02-05',
          estimated: true,
          day: 0,
        },
        {
          slug: 'carnaval-de-barranquilla',
          name: 'Carnaval de Barranquilla',
          place: 'Barranquilla',
          start: '2027-02-06',
          end: '2027-02-09',
          estimated: false,
          day: 1,
        },
      ],
    });
  });

  it('una sola edición por fiesta: la primera que se cruza', () => {
    const result = festivalsInDates(
      { startDate: '2026-12-20', endDate: '2027-01-08' },
      data([
        edition('carnaval-de-negros-y-blancos', '2027-01-02', '2027-01-07'),
        edition('carnaval-de-negros-y-blancos', '2026-12-28', '2026-12-31'),
      ]),
      names,
    );
    expect(result.status === 'list' && result.festivals.map((f) => f.start)).toEqual([
      '2026-12-28',
    ]);
  });

  it(`muestra hasta ${FESTIVALS_SHOWN} y cuenta el total`, () => {
    const many = Object.keys(names).map((slug, index) =>
      edition(slug, `2027-02-0${index + 1}`, '2027-02-09'),
    );
    const result = festivalsInDates(trip, data(many), names);
    expect(result.status).toBe('list');
    if (result.status !== 'list') return;
    expect(result.festivals).toHaveLength(FESTIVALS_SHOWN);
    expect(result.total).toBe(6);
  });

  it('ignora las fiestas que no están en el catálogo', () => {
    expect(
      festivalsInDates(trip, data([edition('no-existe', '2027-02-06', '2027-02-09')]), names),
    ).toEqual({ status: 'none' });
  });

  it('sin cruces responde none', () => {
    expect(
      festivalsInDates(trip, data([edition('feria-de-cali', '2026-12-25', '2026-12-30')]), names),
    ).toEqual({ status: 'none' });
  });

  it('un viaje posterior a los datos cargados responde beyond (sin inventar por mes)', () => {
    expect(
      festivalsInDates(
        { startDate: '2028-02-05', endDate: '2028-02-12' },
        data([edition('carnaval-de-barranquilla', '2027-02-06', '2027-02-09')]),
        names,
      ),
    ).toEqual({ status: 'beyond' });
    expect(festivalsInDates(trip, { coverageEnd: null, editions: [] }, names)).toEqual({
      status: 'beyond',
    });
  });
});
