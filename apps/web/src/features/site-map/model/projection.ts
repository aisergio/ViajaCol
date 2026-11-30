/**
 * Proyección y simplificación del mapa (spec 008, research D-03). Sin dependencias ni alias de ruta:
 * también la importa `scripts/geo/build-map.ts`, que corre con Node sin compilar.
 */

/** Parámetros que guarda `departamentos.json` para proyectar cualquier coordenada del mismo modo. */
export type Projection = { lonMin: number; latMax: number; scale: number; cosLat: number };

/** Ancho del mapa en sus propias unidades; el alto sale de la proyección. */
export const MAP_WIDTH = 1000;
/** Latitud media de Colombia, para corregir el ancho de los grados de longitud. */
export const MID_LATITUDE = 4.5;

export type Point = [x: number, y: number];

const round = (value: number) => Math.round(value * 10) / 10;

/** Proyección equirectangular que deja el área entre `lonMin…lonMax` en `MAP_WIDTH` unidades. */
export function createProjection(bounds: {
  lonMin: number;
  lonMax: number;
  latMax: number;
}): Projection {
  const cosLat = Math.cos((MID_LATITUDE * Math.PI) / 180);
  return {
    lonMin: bounds.lonMin,
    latMax: bounds.latMax,
    scale: MAP_WIDTH / ((bounds.lonMax - bounds.lonMin) * cosLat),
    cosLat,
  };
}

/** `[latitud, longitud]` (el orden del catálogo) → `[x, y]`, con la y hacia el sur como en SVG. */
export function project(
  [lat, lon]: readonly [number, number],
  projection: Projection,
): Point {
  return [
    round((lon - projection.lonMin) * projection.cosLat * projection.scale),
    round((projection.latMax - lat) * projection.scale),
  ];
}

function distanceToSegment([px, py]: Point, [ax, ay]: Point, [bx, by]: Point): number {
  const dx = bx - ax;
  const dy = by - ay;
  const length = dx * dx + dy * dy;
  const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / length));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/**
 * Douglas-Peucker sobre un anillo cerrado: se queda con los puntos que se alejan más de `tolerance` de
 * la recta entre los que se conservan. El primer y el último punto siempre quedan.
 */
export function simplifyRing(points: readonly Point[], tolerance: number): Point[] {
  if (points.length <= 4) return [...points];
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack: Array<[number, number]> = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [start, end] = stack.pop()!;
    let farthest = -1;
    let max = tolerance;
    for (let index = start + 1; index < end; index += 1) {
      const distance = distanceToSegment(points[index]!, points[start]!, points[end]!);
      if (distance > max) {
        max = distance;
        farthest = index;
      }
    }
    if (farthest !== -1) {
      keep[farthest] = 1;
      stack.push([start, farthest], [farthest, end]);
    }
  }
  return points.filter((_, index) => keep[index] === 1);
}

/** Área de un anillo (fórmula del cordón), siempre positiva. */
export function ringArea(points: readonly Point[]): number {
  let sum = 0;
  for (let index = 0; index < points.length; index += 1) {
    const [x1, y1] = points[index]!;
    const [x2, y2] = points[(index + 1) % points.length]!;
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum) / 2;
}

/** `[x1, y1, x2, y2, …]` → trazo SVG cerrado. */
export function ringPath(ring: readonly number[]): string {
  let path = '';
  for (let index = 0; index < ring.length; index += 2) {
    path += `${index === 0 ? 'M' : 'L'}${ring[index]} ${ring[index + 1]}`;
  }
  return `${path}Z`;
}
