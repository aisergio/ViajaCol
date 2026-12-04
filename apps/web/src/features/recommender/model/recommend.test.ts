import { describe, expect, it } from 'vitest';
import type { PublicEdition } from '@viajacol/contracts/fiestas';
import type { ClimateData } from './climateQuery';
import {
  type Preferences,
  type RecommenderCatalog,
  floorCounts,
  recommend,
  thermalFloor,
  tripEnd,
} from './recommend';

const place = (
  slug: string,
  region: 'caribe' | 'andina' | 'amazonia',
  kind: string | null,
  category: 'sitios' | 'experiencias' = 'sitios',
) => ({
  key: `${category}/${slug}`,
  category,
  slug,
  name: slug,
  region,
  regionName: { caribe: 'Caribe', andina: 'Andina', amazonia: 'Amazonía' }[region],
  place: null,
  kind,
});

const catalog: RecommenderCatalog = {
  places: [
    place('playa-blanca', 'caribe', 'playa'),
    place('cartagena', 'caribe', 'historia'),
    place('monserrate', 'andina', 'cultura'),
    place('cocora', 'andina', 'naturaleza'),
    place('finca-cafetera', 'andina', null, 'experiencias'),
    place('amacayacu', 'amazonia', 'parque'),
  ],
  festivals: [
    { slug: 'carnaval', name: 'Carnaval', region: 'caribe', regionName: 'Caribe', place: null },
    { slug: 'feria', name: 'Feria', region: 'andina', regionName: 'Andina', place: null },
  ],
  dishes: [
    { slug: 'sancocho', name: 'Sancocho', region: 'caribe' },
    { slug: 'arepa', name: 'Arepa de huevo', region: 'caribe' },
    { slug: 'mote', name: 'Mote de queso', region: 'caribe' },
    { slug: 'ajiaco', name: 'Ajiaco', region: 'andina' },
  ],
};

const climate: ClimateData = {
  mode: 'typical',
  from: '2027-02-01',
  to: '2027-02-28',
  source: 'Open-Meteo (CC BY 4.0)',
  places: [
    { key: 'sitios/playa-blanca', max: 31, min: 25, rain: null, rainyDays: 1 },
    { key: 'sitios/cartagena', max: 32, min: 25, rain: null, rainyDays: 1 },
    { key: 'sitios/monserrate', max: 16, min: 6, rain: null, rainyDays: 9 },
    { key: 'sitios/cocora', max: 22, min: 13, rain: null, rainyDays: 14 },
    { key: 'experiencias/finca-cafetera', max: 25, min: 15, rain: null, rainyDays: 12 },
    { key: 'sitios/amacayacu', max: 31, min: 22, rain: null, rainyDays: 18 },
  ],
};

const edition = (festival: string, start: string, end: string): PublicEdition => ({
  festival,
  start,
  end,
  status: 'confirmed',
  source: 'https://example.org',
  note: null,
});
const editions = [
  edition('carnaval', '2027-02-06', '2027-02-09'),
  edition('feria', '2027-08-01', '2027-08-10'),
];

const prefs = (over: Partial<Preferences> = {}): Preferences => ({
  start: '2027-02-05',
  climate: 'calido',
  interests: ['naturaleza'],
  days: 7,
  ...over,
});

describe('thermalFloor', () => {
  it.each([
    [31, 24, 'calido'],
    [24, 24, 'calido'],
    [24, 17, 'templado'],
    [18, 16, 'templado'],
    [20, 13, 'frio'],
  ] as const)('máxima %i y mínima %i → %s', (max, min, floor) => {
    expect(thermalFloor(max, min)).toBe(floor);
  });
});

describe('floorCounts', () => {
  it('cuenta los lugares de cada piso térmico', () => {
    expect(floorCounts(climate)).toEqual({ calido: 3, templado: 2, frio: 1 });
  });
  it('sin clima no hay conteos', () => {
    expect(floorCounts(null)).toBeNull();
  });
});

describe('recommend', () => {
  it('calcula el último día del viaje', () => {
    expect(tripEnd('2027-02-05', 7)).toBe('2027-02-11');
    expect(recommend(prefs(), catalog, climate, editions).end).toBe('2027-02-11');
  });

  it('con una semana sugiere dos regiones, las de clima cálido y naturaleza primero', () => {
    const result = recommend(prefs(), catalog, climate, editions);
    expect(result.regions.map((region) => region.region)).toEqual(['caribe', 'amazonia']);
    expect(result.regions[0]!.places.map((item) => item.slug)).toEqual([
      'playa-blanca',
      'cartagena',
    ]);
    expect(result.regions[0]!.climate).toEqual({
      max: 32,
      min: 25,
      floor: 'calido',
      rain: null,
      rainyDays: 1,
    });
    expect(result.exactClimate).toBe(true);
  });

  it('los días fijan cuántas regiones salen', () => {
    expect(recommend(prefs({ days: 3 }), catalog, climate, editions).regions).toHaveLength(1);
    expect(recommend(prefs({ days: 14 }), catalog, climate, editions).regions).toHaveLength(3);
  });

  it('el clima frío pone primero la región andina', () => {
    const result = recommend(
      prefs({ climate: 'frio', interests: ['cultura'] }),
      catalog,
      climate,
      editions,
    );
    expect(result.regions[0]!.region).toBe('andina');
    expect(result.regions[0]!.places[0]!.slug).toBe('monserrate');
  });

  it('trae las fiestas cuya edición toca las fechas y, si se eligen, suman', () => {
    const result = recommend(
      prefs({ climate: 'igual', interests: ['fiestas'], days: 3 }),
      catalog,
      climate,
      editions,
    );
    expect(result.regions[0]!.region).toBe('caribe');
    expect(result.regions[0]!.festivals.map((item) => item.slug)).toEqual(['carnaval']);
    expect(result.regions[0]!.festivals[0]!.edition.start).toBe('2027-02-06');
  });

  it('con «comida» trae dos platos de cada región, por nombre', () => {
    const result = recommend(prefs({ interests: ['comida'], days: 3 }), catalog, climate, editions);
    expect(result.regions[0]!.dishes.map((dish) => dish.name)).toEqual([
      'Arepa de huevo',
      'Mote de queso',
    ]);
  });

  it('sin clima ordena solo por gustos y no marca el clima', () => {
    const result = recommend(
      prefs({ interests: ['experiencias'], days: 3 }),
      catalog,
      null,
      editions,
    );
    expect(result.regions[0]!.region).toBe('andina');
    expect(result.regions[0]!.places[0]!.slug).toBe('finca-cafetera');
    expect(result.regions[0]!.climate).toBeNull();
    expect(result.exactClimate).toBe(true);
  });

  it('avisa si ningún lugar sugerido tiene el clima pedido', () => {
    const cold = {
      ...climate,
      places: climate.places.map((item) => ({ ...item, max: 30, min: 24 })),
    };
    const result = recommend(prefs({ climate: 'frio' }), catalog, cold, editions);
    expect(result.exactClimate).toBe(false);
  });

  it('la lluvia de la región sale de todos sus lugares, no del primero', () => {
    const forecast: ClimateData = {
      ...climate,
      mode: 'forecast',
      places: climate.places.map((item) => ({
        ...item,
        rainyDays: null,
        rain: item.key === 'sitios/cartagena' ? 80 : 20,
      })),
    };
    const caribe = recommend(prefs(), catalog, forecast, editions).regions[0]!;
    // Playa Blanca va primero (cálida y de naturaleza) con 20 %; la región dice la más alta: 80 %.
    expect(caribe.places[0]!.slug).toBe('playa-blanca');
    expect(caribe.climate).toMatchObject({ rain: 80, rainyDays: null });

    const andina = recommend(
      prefs({ climate: 'frio', interests: ['cultura'], days: 3 }),
      catalog,
      climate,
      editions,
    ).regions[0]!;
    // Clima típico: el promedio de los días de lluvia de Monserrate (9), Cocora (14) y la finca (12).
    expect(andina.climate).toMatchObject({ rain: null, rainyDays: 12 });
  });

  it('el idioma no cambia qué lugares salen cuando hay empates', () => {
    const islands = ['san-andres', 'providencia', 'gorgona', 'seaflower', 'johnny-cay'].map(
      (slug) => place(slug, 'caribe', 'playa'),
    );
    const keys = (letters: string) =>
      recommend(
        prefs({ climate: 'igual' }),
        {
          ...catalog,
          places: islands.map((item, index) => ({ ...item, name: `Isla ${letters[index]}` })),
        },
        null,
        [],
      )
        .regions.flatMap((region) => region.places.map((item) => item.key))
        .sort();
    // Cinco lugares empatados y una semana (4 lugares): queda fuera el mismo con los nombres de
    // cualquier idioma, aunque ordenen al revés.
    expect(keys('abcde')).toHaveLength(4);
    expect(keys('edcba')).toEqual(keys('abcde'));
  });

  it('los empates se rompen por el identificador, así el resultado es estable', () => {
    const first = recommend(prefs({ climate: 'igual', interests: ['comida'] }), catalog, null, []);
    const second = recommend(prefs({ climate: 'igual', interests: ['comida'] }), catalog, null, []);
    expect(first).toEqual(second);
    expect(first.regions.map((region) => region.region)).toEqual(['amazonia', 'andina']);
  });
});
