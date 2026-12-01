import { REGION_SLUGS } from '@viajacol/content/constants';
import { describe, expect, it } from 'vitest';
import { filtersHref, REGION_COLORS, toPins, type MapSite } from './siteMap';

function site(slug: string, region: MapSite['region'], x = 10, y = 20): MapSite {
  return {
    slug,
    name: slug.toUpperCase(),
    place: 'Lugar',
    summary: 'Resumen de prueba del sitio.',
    region,
    regionName: region,
    x,
    y,
  };
}

const sites = [site('a', 'caribe'), site('b', 'andina'), site('c', 'caribe')];

describe('toPins', () => {
  it('sin filtros, ningún marcador queda atenuado', () => {
    const pins = toPins(sites, null, null);
    expect(pins.map((pin) => [pin.slug, pin.dimmed, pin.selected])).toEqual([
      ['a', false, false],
      ['b', false, false],
      ['c', false, false],
    ]);
  });

  it('atenúa los que no pasan el filtro y resalta el elegido, que se dibuja al final', () => {
    const pins = toPins(sites, new Set(['a', 'c']), 'a');
    expect(pins.map((pin) => [pin.slug, pin.dimmed, pin.selected])).toEqual([
      ['b', true, false],
      ['c', false, false],
      ['a', false, true],
    ]);
  });

  it('conserva la posición y la región de cada sitio', () => {
    const [pin] = toPins([site('a', 'insular', 900, 30)], null, null);
    expect(pin).toMatchObject({ x: 900, y: 30, region: 'insular', name: 'A' });
  });
});

describe('filtersHref', () => {
  it('lleva la región y el texto a la otra vista', () => {
    expect(filtersHref('/mapa', { region: 'caribe', query: 'playa azul' })).toBe(
      '/mapa?region=caribe&q=playa+azul',
    );
  });

  it('sin filtros deja la ruta sola y no lleva texto vacío', () => {
    expect(filtersHref('/sitios', { region: null, query: '  ' })).toBe('/sitios');
  });

  it('puede agregar el sitio elegido', () => {
    expect(filtersHref('/mapa', { region: null, query: '' }, 'valle-de-cocora')).toBe(
      '/mapa?sitio=valle-de-cocora',
    );
  });
});

describe('REGION_COLORS', () => {
  it('tiene un color distinto para cada región', () => {
    expect(Object.keys(REGION_COLORS).sort()).toEqual([...REGION_SLUGS].sort());
    expect(new Set(Object.values(REGION_COLORS)).size).toBe(REGION_SLUGS.length);
  });
});
