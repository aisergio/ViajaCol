import { describe, expect, it } from 'vitest';
import { getCards } from '@viajacol/content';
import {
  detectCategories,
  detectMonths,
  detectRegions,
  MAX_CANDIDATES,
  normalize,
  selectCandidates,
} from './candidates';

const TODAY = '2026-12-07';

describe('detección de regiones y meses', () => {
  it('reconoce regiones por su nombre y sus alias, sin tildes ni mayúsculas', () => {
    expect(detectRegions('¿Qué hay en el Pacífico?')).toEqual(['pacifica']);
    expect(detectRegions('Quiero ir a los Llanos y a San Andrés')).toEqual([
      'orinoquia',
      'insular',
    ]);
    expect(detectRegions('What to do in the Caribbean?')).toEqual(['caribe']);
    expect(detectRegions('hola')).toEqual([]);
  });

  it('reconoce meses en español y en inglés', () => {
    expect(detectMonths('fiestas en febrero')).toEqual([2]);
    expect(detectMonths('festivals in September or October')).toEqual([9, 10]);
    expect(detectMonths('sin mes')).toEqual([]);
  });

  it('reconoce el tipo de ficha que pide la pregunta', () => {
    expect(detectCategories('¿Qué platos típicos hay?')).toEqual(['platos']);
    expect(detectCategories('festivals and places to visit')).toEqual(['sitios', 'fiestas']);
    expect(detectCategories('hola')).toEqual([]);
  });

  it('normaliza tildes y mayúsculas', () => {
    expect(normalize('Pacífico ÑANDÚ')).toBe('pacifico nandu');
  });
});

describe('selectCandidates', () => {
  it('prioriza las fichas de la región nombrada e incluye su guía', () => {
    const candidates = selectCandidates({
      locale: 'es',
      texts: ['¿Qué platos típicos tiene el Pacífico?'],
      today: TODAY,
    });
    const pacificDishes = getCards('platos', 'es').filter((card) => card.region === 'pacifica');
    expect(pacificDishes.length).toBeGreaterThan(0);
    expect(
      candidates.some((c) => c.kind === 'plato' && c.region === pacificDishes[0]!.regionName),
    ).toBe(true);
    const guide = candidates.find((c) => c.kind === 'guia');
    expect(guide).toMatchObject({
      slug: 'pacifica',
      href: '/ViajaCol/guias/pacifica',
      addable: false,
    });
  });

  it('pone primero el tipo de ficha que pide la pregunta', () => {
    const candidates = selectCandidates({
      locale: 'es',
      texts: ['¿Qué platos típicos tiene el Pacífico?'],
      today: TODAY,
    });
    expect(candidates[0]?.kind).toBe('plato');
    expect(candidates[1]?.kind).toBe('plato');
  });

  it('numera desde 1, no repite y respeta el tope', () => {
    const candidates = selectCandidates({
      locale: 'es',
      texts: ['fiestas sitios platos experiencias caribe andina pacífico llanos amazonía'],
      today: TODAY,
    });
    expect(candidates.length).toBeLessThanOrEqual(MAX_CANDIDATES);
    expect(candidates.map((c) => c.n)).toEqual(candidates.map((_, i) => i + 1));
    const keys = candidates.map((c) => `${c.kind}:${c.slug}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('suma fiestas del mes pedido con sus meses en el idioma', () => {
    const candidates = selectCandidates({
      locale: 'es',
      texts: ['¿Qué fiestas hay en febrero?'],
      today: TODAY,
    });
    const festival = candidates.find((c) => c.kind === 'fiesta');
    expect(festival?.when).toMatch(/febrero/);
  });

  it('usa las rutas en inglés cuando la página está en inglés', () => {
    const candidates = selectCandidates({
      locale: 'en',
      texts: ['Caribbean festivals'],
      today: TODAY,
    });
    expect(candidates.every((c) => c.href.startsWith('/ViajaCol/en/'))).toBe(true);
    expect(candidates.find((c) => c.kind === 'guia')?.name).toMatch(/region guide$/);
  });

  it('con un viaje, propone las fiestas que coinciden con sus fechas y su ventana', () => {
    const festival = getCards('fiestas', 'es').find((card) => card.region === 'pacifica')!;
    const candidates = selectCandidates({
      locale: 'es',
      texts: ['¿Qué me recomiendas para mi viaje?'],
      today: TODAY,
      trip: { regions: ['pacifica'], startDate: '2027-09-25', endDate: '2027-10-02' },
      editions: [
        {
          festival: festival.slug,
          start: '2027-09-20',
          end: '2027-10-04',
          status: 'confirmed',
          source: 'https://example.org',
          note: null,
        },
      ],
    });
    const match = candidates.find((c) => c.slug === festival.slug);
    expect(match?.window).toEqual({ start: '2027-09-20', end: '2027-10-04' });
    expect(match?.when).toBe('2027-09-20 – 2027-10-04');
    expect(candidates.find((c) => c.kind === 'guia')?.slug).toBe('pacifica');
  });

  it('sin pistas da una muestra variada para orientar', () => {
    const candidates = selectCandidates({ locale: 'es', texts: ['hola'], today: TODAY });
    expect(new Set(candidates.map((c) => c.kind)).size).toBeGreaterThanOrEqual(4);
    expect(candidates.every((c) => c.addable)).toBe(true);
  });

  it('recorta los resúmenes largos', () => {
    const candidates = selectCandidates({ locale: 'es', texts: ['caribe'], today: TODAY });
    expect(candidates.every((c) => c.summary.length <= 160)).toBe(true);
  });
});
