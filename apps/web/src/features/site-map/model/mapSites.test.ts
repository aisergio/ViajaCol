import { describe, expect, it } from 'vitest';
import { getMapSites, MAP_SIZE } from './mapSites';

describe('getMapSites', () => {
  it('trae los 30 sitios en el idioma pedido, dentro del mapa', () => {
    const es = getMapSites('es');
    expect(es).toHaveLength(30);
    for (const site of es) {
      expect(site.x).toBeGreaterThan(0);
      expect(site.x).toBeLessThan(MAP_SIZE.width);
      expect(site.y).toBeGreaterThan(0);
      expect(site.y).toBeLessThan(MAP_SIZE.height);
      expect(site.summary.length).toBeGreaterThan(20);
    }
    const cocora = es.find((site) => site.slug === 'valle-de-cocora');
    expect(cocora).toMatchObject({
      name: 'Valle de Cocora',
      region: 'andina',
      regionName: 'Andina',
    });
    expect(cocora?.place).toContain('Quindío');
  });

  it('usa los nombres en inglés en /en', () => {
    const san = getMapSites('en').find((site) => site.slug === 'isla-de-san-andres');
    expect(san).toMatchObject({ region: 'insular', regionName: 'Islands' });
  });

  it('pone a Leticia al sur y al este de Bogotá, y San Andrés al noroeste', () => {
    const sites = new Map(getMapSites('es').map((site) => [site.slug, site]));
    const bogota = sites.get('monserrate')!;
    const leticia = sites.get('leticia')!;
    const sanAndres = sites.get('isla-de-san-andres')!;
    expect(leticia.y).toBeGreaterThan(bogota.y);
    expect(leticia.x).toBeGreaterThan(bogota.x);
    expect(sanAndres.y).toBeLessThan(bogota.y);
    expect(sanAndres.x).toBeLessThan(bogota.x);
  });
});
