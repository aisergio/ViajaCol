import { describe, expect, it } from 'vitest';
import { addCatalogItem, newTrip, toTripView } from '@/domain/trip';
import { catalogRef, catalogRefs, catalogTitle } from './catalog';
import { festivalsForTrip, tripMonths } from './context';

describe('tripMonths', () => {
  it('lista los meses que toca el viaje, también al cambiar de año', () => {
    expect(tripMonths('2026-12-30', '2027-01-02')).toEqual([12, 1]);
    expect(tripMonths('2026-08-01', '2026-08-03')).toEqual([8]);
  });
});

describe('festivalsForTrip (US7, escenario 2)', () => {
  it('un viaje en agosto sugiere la Feria de las Flores, con su enlace y su lugar', () => {
    const festivals = festivalsForTrip({ startDate: '2026-08-01', endDate: '2026-08-03' }, 'es');
    const flores = festivals.find((festival) => festival.slug === 'feria-de-las-flores');
    expect(flores).toMatchObject({
      name: 'Feria de las Flores',
      ref: { href: '/fiestas/feria-de-las-flores' },
    });
    expect(flores?.when.length).toBeGreaterThan(3);
    expect(flores?.ref.coords).toHaveLength(2);
  });

  it('solo trae fiestas de los meses del viaje y en el idioma pedido', () => {
    const august = festivalsForTrip({ startDate: '2026-08-01', endDate: '2026-08-03' }, 'en').map(
      (f) => f.slug,
    );
    const march = festivalsForTrip({ startDate: '2026-03-01', endDate: '2026-03-03' }, 'en').map(
      (f) => f.slug,
    );
    expect(august).toContain('feria-de-las-flores');
    expect(march).not.toContain('feria-de-las-flores');
  });
});

describe('festivalsForTrip con las ediciones (spec 005, US5)', () => {
  const data = {
    coverageEnd: '2027-12-31',
    editions: [
      {
        festival: 'carnaval-de-barranquilla',
        start: '2027-02-06',
        end: '2027-02-09',
        status: 'confirmed' as const,
        source: 'https://example.org/carnaval',
        note: null,
      },
      {
        festival: 'carnaval-del-perdon',
        start: '2027-02-08',
        end: '2027-02-08',
        status: 'estimated' as const,
        source: 'https://example.org/perdon',
        note: null,
      },
    ],
  };

  it('sugiere solo las fiestas cuyas fechas se cruzan con el viaje, con esas fechas', () => {
    const during = festivalsForTrip({ startDate: '2027-02-05', endDate: '2027-02-12' }, 'es', data);
    expect(during.map((festival) => festival.slug)).toEqual([
      'carnaval-de-barranquilla',
      'carnaval-del-perdon',
    ]);
    expect(during[0]?.when).toMatch(/6.*9.*feb/i);
  });

  it('un viaje en febrero que no toca el carnaval ya no lo sugiere', () => {
    expect(
      festivalsForTrip({ startDate: '2027-02-01', endDate: '2027-02-05' }, 'es', data),
    ).toEqual([]);
  });

  it('sin ediciones, o después de los datos cargados, vuelve a comparar por mes', () => {
    const byMonth = (data: Parameters<typeof festivalsForTrip>[2]) =>
      festivalsForTrip({ startDate: '2028-02-01', endDate: '2028-02-05' }, 'es', data).map(
        (festival) => festival.slug,
      );
    expect(byMonth(null)).toContain('carnaval-de-barranquilla');
    expect(byMonth(data)).toContain('carnaval-de-barranquilla');
  });
});

describe('referencias del catálogo', () => {
  it('da el nombre en el idioma pedido, el enlace, el lugar y las coordenadas', () => {
    expect(catalogTitle('fiesta', 'feria-de-manizales', 'en')).toBe('Manizales Fair');
    expect(catalogRef('sitio', 'monserrate', 'es')).toMatchObject({
      name: 'Cerro de Monserrate',
      href: '/sitios/monserrate',
    });
    expect(catalogRef('sitio', 'no-existe', 'es')).toBeNull();
  });

  it('arma el mapa de un viaje: las notas no cuentan y una ficha retirada queda en null', () => {
    const now = new Date('2026-11-27T15:00:00.000Z');
    let trip = toTripView(
      newTrip({
        sub: 's',
        tripId: 't',
        details: {
          name: 'X',
          startDate: '2026-12-01',
          endDate: '2026-12-02',
          travelers: 1,
          budget: 0,
        },
        now,
      }),
    );
    trip = addCatalogItem(
      trip,
      { id: 'a', kind: 'plato', slug: 'bandeja-paisa', title: 'Bandeja' },
      now,
    );
    trip = addCatalogItem(
      trip,
      { id: 'b', kind: 'sitio', slug: 'ya-no-existe', title: 'Viejo' },
      now,
    );
    const refs = catalogRefs(trip.items, 'es');
    expect(Object.keys(refs).sort()).toEqual(['plato:bandeja-paisa', 'sitio:ya-no-existe']);
    expect(refs['plato:bandeja-paisa']?.coords).toBeNull();
    expect(refs['sitio:ya-no-existe']).toBeNull();
  });
});
