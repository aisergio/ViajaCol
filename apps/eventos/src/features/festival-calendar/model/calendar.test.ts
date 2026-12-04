import { describe, expect, it } from 'vitest';
import type { PublicEdition } from '@viajacol/contracts/fiestas';
import { type CalendarFestival, buildCalendar, monthWindow } from './calendar';
import {
  NO_FILTERS,
  hasCalendarFilters,
  sameCalendarFilters,
  sanitizeCalendarFilters,
} from './filters';

const festival = (
  slug: string,
  region: CalendarFestival['region'],
  unesco = false,
): CalendarFestival => ({
  slug,
  name: slug,
  region,
  regionName: region,
  place: 'Lugar',
  unesco,
});

const edition = (slug: string, start: string, end: string): PublicEdition => ({
  festival: slug,
  start,
  end,
  status: 'confirmed',
  source: 'https://example.org',
  note: null,
});

const festivals = [
  festival('carnaval-de-barranquilla', 'caribe', true),
  festival('feria-de-cali', 'pacifica'),
  festival('fiestas-de-san-pacho', 'pacifica', true),
  festival('feria-de-manizales', 'andina'),
];

const editions = [
  edition('feria-de-cali', '2026-12-25', '2026-12-30'),
  edition('feria-de-manizales', '2027-01-02', '2027-01-10'),
  edition('carnaval-de-barranquilla', '2027-02-06', '2027-02-09'),
  edition('fiestas-de-san-pacho', '2027-09-19', '2027-10-05'),
  edition('feria-de-cali', '2027-12-25', '2027-12-30'),
  edition('festival-que-no-existe', '2027-01-15', '2027-01-16'),
];

const build = (today: string, filters = NO_FILTERS, coverageEnd: string | null = '2027-12-31') =>
  buildCalendar({ editions, coverageEnd, festivals, today, filters });

describe('monthWindow', () => {
  it('son doce meses desde el actual, cruzando el año', () => {
    const window = monthWindow('2026-11-29');
    expect(window).toHaveLength(12);
    expect(window[0]).toEqual({ key: '2026-11', year: 2026, month: 11 });
    expect(window[2]).toEqual({ key: '2027-01', year: 2027, month: 1 });
    expect(window.at(-1)).toEqual({ key: '2027-10', year: 2027, month: 10 });
  });
});

describe('buildCalendar', () => {
  it('agrupa por el mes de inicio, solo dentro de la ventana y con fiestas del catálogo', () => {
    const calendar = build('2026-11-29');
    const byKey = Object.fromEntries(calendar.months.map((month) => [month.key, month]));

    expect(calendar.months).toHaveLength(12);
    expect(byKey['2026-12']!.entries.map((entry) => entry.festival.slug)).toEqual([
      'feria-de-cali',
    ]);
    expect(byKey['2027-01']!.entries.map((entry) => entry.festival.slug)).toEqual([
      'feria-de-manizales',
    ]);
    expect(byKey['2027-09']!.entries.map((entry) => entry.edition.end)).toEqual(['2027-10-05']);
    // La Feria de Cali de 2027 cae fuera de la ventana (termina en octubre de 2027).
    expect(calendar.count).toBe(4);
  });

  it('los meses vacíos dicen si no hay fiestas o si aún no hay datos', () => {
    const calendar = build('2026-11-29', NO_FILTERS, '2027-08-31');
    const status = Object.fromEntries(calendar.months.map((month) => [month.key, month.status]));

    expect(status['2026-11']).toBe('empty');
    expect(status['2026-12']).toBe('events');
    expect(status['2027-03']).toBe('empty');
    expect(status['2027-10']).toBe('not-loaded');
  });

  it('sin datos cargados, ningún mes dice «vacío»', () => {
    const calendar = buildCalendar({
      editions: [],
      coverageEnd: null,
      festivals,
      today: '2026-11-29',
      filters: NO_FILTERS,
    });
    expect(calendar.months.every((month) => month.status === 'not-loaded')).toBe(true);
    expect(calendar.next).toBeNull();
  });

  it('omite las ediciones que ya terminaron', () => {
    const calendar = build('2027-01-11');
    expect(
      calendar.months.flatMap((month) => month.entries.map((entry) => entry.festival.slug)),
    ).not.toContain('feria-de-manizales');
  });

  it('una edición en curso que empezó el mes anterior aparece en el primer mes, marcada', () => {
    const calendar = build('2027-10-02');
    const first = calendar.months[0]!;
    expect(first.key).toBe('2027-10');
    expect(first.entries[0]).toMatchObject({
      ongoing: true,
      festival: { slug: 'fiestas-de-san-pacho' },
    });
    expect(calendar.next?.festival.slug).toBe('fiestas-de-san-pacho');
  });

  it('la próxima fiesta es la primera que aparece', () => {
    expect(build('2026-11-29').next?.festival.slug).toBe('feria-de-cali');
  });

  it('con filtros, solo muestra los meses con resultados', () => {
    const pacific = build('2026-11-29', { ...NO_FILTERS, region: 'pacifica' });
    expect(pacific.months.map((month) => month.key)).toEqual(['2026-12', '2027-09']);
    expect(pacific.count).toBe(2);

    const unesco = build('2026-11-29', { ...NO_FILTERS, unesco: true });
    expect(unesco.months.map((month) => month.key)).toEqual(['2027-02', '2027-09']);

    const february = build('2026-11-29', { ...NO_FILTERS, month: 2 });
    expect(february.months.map((month) => month.key)).toEqual(['2027-02']);
  });

  it('sin resultados no hay meses ni próxima fiesta', () => {
    const calendar = build('2026-11-29', { month: 2, region: 'andina', unesco: false });
    expect(calendar.months).toEqual([]);
    expect(calendar.next).toBeNull();
    expect(calendar.count).toBe(0);
  });
});

describe('filtros del calendario', () => {
  it('ignora los valores inválidos', () => {
    expect(sanitizeCalendarFilters({ mes: 13, region: 'marte', unesco: null })).toEqual(NO_FILTERS);
    expect(sanitizeCalendarFilters({ mes: 2.5 })).toEqual(NO_FILTERS);
  });

  it('acepta los válidos', () => {
    const filters = sanitizeCalendarFilters({ mes: 2, region: 'caribe', unesco: true });
    expect(filters).toEqual({ month: 2, region: 'caribe', unesco: true });
    expect(hasCalendarFilters(filters)).toBe(true);
    expect(hasCalendarFilters(NO_FILTERS)).toBe(false);
  });

  it('compara los filtros por valor', () => {
    expect(sameCalendarFilters(NO_FILTERS, { month: null, region: null, unesco: false })).toBe(
      true,
    );
    expect(sameCalendarFilters(NO_FILTERS, { ...NO_FILTERS, unesco: true })).toBe(false);
    expect(sameCalendarFilters({ ...NO_FILTERS, month: 2 }, { ...NO_FILTERS, month: 3 })).toBe(
      false,
    );
    expect(sameCalendarFilters({ ...NO_FILTERS, region: 'caribe' }, NO_FILTERS)).toBe(false);
  });
});
