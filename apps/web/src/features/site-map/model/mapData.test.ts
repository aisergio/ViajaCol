import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { catalog, REGION_SLUGS } from '@viajacol/content';
import mapData from '@viajacol/content/data/geo/departamentos.json';
import { describe, expect, it } from 'vitest';
import { climatePlaces } from '@/server/recommender/climate';
import { buildSitesGeoJson, type SitesGeoJson } from './geojson';
import { MAP_WIDTH, project } from './projection';

const geoJsonPath = join(__dirname, '..', '..', '..', '..', 'public', 'geo', 'sitios.geojson');
const published = JSON.parse(readFileSync(geoJsonPath, 'utf8')) as SitesGeoJson;

describe('departamentos.json (generado por scripts/geo/build-map.ts)', () => {
  it('trae los 33 departamentos de Colombia, cada uno con una región', () => {
    expect(mapData.departments).toHaveLength(33);
    const catalogDepartments = new Set(catalog.regiones.flatMap((region) => region.departments));
    for (const department of mapData.departments) {
      expect(catalogDepartments.has(department.name)).toBe(true);
      expect(REGION_SLUGS).toContain(department.region);
      expect(department.polygons.length).toBeGreaterThan(0);
    }
  });

  it('dibuja en Pacífica los departamentos que el catálogo pone en dos regiones (sesión 2026-11-30)', () => {
    const regionOf = (name: string) => mapData.departments.find((d) => d.name === name)?.region;
    expect(regionOf('Valle del Cauca')).toBe('pacifica');
    expect(regionOf('Cauca')).toBe('pacifica');
    expect(regionOf('Nariño')).toBe('pacifica');
    expect(regionOf('Bogotá D. C.')).toBe('andina');
    expect(regionOf('San Andrés, Providencia y Santa Catalina')).toBe('insular');
  });

  it('cubre las seis regiones', () => {
    expect(new Set(mapData.departments.map((d) => d.region))).toEqual(new Set(REGION_SLUGS));
  });

  it('cabe en el lienzo y pesa poco', () => {
    expect(mapData.width).toBe(MAP_WIDTH);
    for (const department of mapData.departments) {
      for (const polygon of department.polygons) {
        for (const ring of polygon) {
          expect(ring.length % 2).toBe(0);
          for (const [index, value] of ring.entries()) {
            const limit = index % 2 === 0 ? mapData.width : mapData.height;
            expect(value).toBeGreaterThanOrEqual(0);
            expect(value).toBeLessThanOrEqual(limit);
          }
        }
      }
    }
    expect(JSON.stringify(mapData).length).toBeLessThan(60_000);
  });

  it('deja cada sitio dentro del lienzo', () => {
    for (const site of catalog.sitios) {
      const [x, y] = project(site.coords, mapData.projection);
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(mapData.width);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(mapData.height);
    }
  });
});

describe('public/geo/sitios.geojson', () => {
  it('coincide con el catálogo (si falla, corre scripts/geo/build-map.ts)', () => {
    expect(published).toEqual(buildSitesGeoJson(catalog.sitios));
    expect(published.features).toHaveLength(30);
  });

  it('usa las mismas coordenadas que el clima de la spec 009', () => {
    const climate = new Map(climatePlaces().map((place) => [place.key, place.coords]));
    for (const feature of published.features) {
      const [lon, lat] = feature.geometry.coordinates;
      expect(climate.get(`sitios/${feature.properties.slug}`)).toEqual([lat, lon]);
    }
  });
});
