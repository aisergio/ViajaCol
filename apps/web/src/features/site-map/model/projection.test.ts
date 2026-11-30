import { describe, expect, it } from 'vitest';
import {
  createProjection,
  MAP_WIDTH,
  project,
  ringArea,
  ringPath,
  simplifyRing,
  type Point,
} from './projection';

const projection = createProjection({ lonMin: -82, lonMax: -66, latMax: 14 });

describe('project', () => {
  it('lleva el borde oeste y norte a 0 y el borde este a MAP_WIDTH', () => {
    expect(project([14, -82], projection)).toEqual([0, 0]);
    expect(project([14, -66], projection)[0]).toBeCloseTo(MAP_WIDTH, 0);
  });

  it('pone el sur más abajo (y mayor) y el este más a la derecha', () => {
    const [bogotaX, bogotaY] = project([4.6, -74.07], projection);
    const [leticiaX, leticiaY] = project([-4.2, -69.94], projection);
    expect(leticiaY).toBeGreaterThan(bogotaY);
    expect(leticiaX).toBeGreaterThan(bogotaX);
  });

  it('usa la misma escala en los dos ejes, corregida por la latitud media', () => {
    const [x] = project([14, -81], projection);
    const [, y] = project([13, -82], projection);
    expect(x / y).toBeCloseTo(projection.cosLat, 2);
  });

  it('redondea a un decimal', () => {
    const [x, y] = project([4.6058, -74.056], projection);
    expect(Math.round(x * 10) / 10).toBe(x);
    expect(Math.round(y * 10) / 10).toBe(y);
  });
});

describe('simplifyRing', () => {
  it('quita los puntos casi alineados y conserva las esquinas', () => {
    const ring: Point[] = [
      [0, 0],
      [5, 0.2],
      [10, 0],
      [10, 10],
      [0, 10],
      [0, 0],
    ];
    expect(simplifyRing(ring, 1)).toEqual([
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
      [0, 0],
    ]);
  });

  it('deja los anillos muy cortos como están', () => {
    const ring: Point[] = [
      [0, 0],
      [1, 0],
      [0, 1],
      [0, 0],
    ];
    expect(simplifyRing(ring, 5)).toEqual(ring);
  });
});

describe('ringArea y ringPath', () => {
  it('calcula el área sin importar el sentido', () => {
    const square: Point[] = [
      [0, 0],
      [4, 0],
      [4, 4],
      [0, 4],
    ];
    expect(ringArea(square)).toBe(16);
    expect(ringArea([...square].reverse())).toBe(16);
  });

  it('escribe un trazo SVG cerrado', () => {
    expect(ringPath([0, 0, 10, 0, 10, 5])).toBe('M0 0L10 0L10 5Z');
  });
});
