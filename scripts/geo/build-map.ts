/**
 * Datos del mapa de sitios (spec 008, research D-02 a D-04).
 *
 *   node scripts/geo/build-map.ts <ne_10m_admin_1_states_provinces.geojson>
 *
 * Lee los departamentos de Colombia de Natural Earth 1:10m («Admin 1 – States, Provinces», dominio
 * público, https://www.naturalearthdata.com) y el catálogo, y escribe:
 *   packages/content/data/geo/departamentos.json  33 departamentos proyectados y simplificados, con la
 *                                                 región del catálogo
 *   apps/web/public/geo/sitios.geojson            los 30 sitios en GeoJSON (RFC 7946)
 *
 * El archivo de Natural Earth (40,7 MB) no se versiona: se descarga una vez desde
 * https://github.com/nvkelso/natural-earth-vector (carpeta `geojson/`) y se pasa su ruta.
 * Se ejecuta con Node 22.6+ (tipos eliminados en tiempo de carga, sin dependencias).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSitesGeoJson } from '../../apps/web/src/features/site-map/model/geojson.ts';
import {
  createProjection,
  project,
  ringArea,
  simplifyRing,
  type Point,
} from '../../apps/web/src/features/site-map/model/projection.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DATA = join(ROOT, 'packages', 'content', 'data');
const OUT_MAP = join(DATA, 'geo', 'departamentos.json');
const OUT_SITES = join(ROOT, 'apps', 'web', 'public', 'geo', 'sitios.geojson');
const SOURCE = 'Natural Earth 1:10m Admin 1 – States, Provinces (dominio público)';
/** Tolerancia de Douglas-Peucker en unidades del mapa (1000 de ancho): menos de un píxel del póster. */
const TOLERANCE = 1.2;
/** Islas y agujeros más pequeños que esto (unidades²) se descartan, salvo en la región insular. */
const MIN_AREA = 3;
/** Margen alrededor del país, en grados. */
const PADDING = 0.25;
/** Nombres de Natural Earth que el catálogo escribe distinto. */
const NAME_FIXES: Record<string, string> = {
  Bogota: 'Bogotá D. C.',
  'San Andrés y Providencia': 'San Andrés, Providencia y Santa Catalina',
};
/** El catálogo pone Valle del Cauca, Cauca y Nariño en dos regiones: el mapa los dibuja en Pacífica. */
const SHARED_REGION = 'pacifica';

type Position = [longitude: number, latitude: number];
type Geometry =
  | { type: 'Polygon'; coordinates: Position[][] }
  | { type: 'MultiPolygon'; coordinates: Position[][][] };
type Feature = { properties: { adm0_a3: string; name: string | null }; geometry: Geometry };
type RegionEntry = { slug: string; departments: string[] };

const source = process.argv[2];
if (!source) {
  console.error('Uso: node scripts/geo/build-map.ts <ne_10m_admin_1_states_provinces.geojson>');
  process.exit(1);
}

const naturalEarth = JSON.parse(readFileSync(source, 'utf8')) as { features: Feature[] };
const regiones = JSON.parse(readFileSync(join(DATA, 'regiones.json'), 'utf8')) as RegionEntry[];
const sitios = JSON.parse(readFileSync(join(DATA, 'sitios.json'), 'utf8'));

const regionsByDepartment = new Map<string, string[]>();
for (const region of regiones) {
  for (const department of region.departments) {
    regionsByDepartment.set(department, [
      ...(regionsByDepartment.get(department) ?? []),
      region.slug,
    ]);
  }
}

function regionOf(department: string): string {
  const regions = regionsByDepartment.get(department) ?? [];
  if (regions.length === 1) return regions[0]!;
  if (regions.includes(SHARED_REGION)) return SHARED_REGION;
  throw new Error(
    `«${department}» no tiene una región clara en regiones.json: ${regions.join(', ')}`,
  );
}

// Un polígono sin nombre (19 puntos, fuera de los departamentos) se descarta (research D-04).
const features = naturalEarth.features.filter(
  (feature) => feature.properties.adm0_a3 === 'COL' && feature.properties.name,
);
const departments = features.map((feature) => {
  const name = NAME_FIXES[feature.properties.name!] ?? feature.properties.name!;
  const polygons =
    feature.geometry.type === 'Polygon'
      ? [feature.geometry.coordinates]
      : feature.geometry.coordinates;
  return { name, region: regionOf(name), polygons };
});

let lonMin = Infinity;
let lonMax = -Infinity;
let latMin = Infinity;
let latMax = -Infinity;
for (const department of departments) {
  for (const polygon of department.polygons) {
    for (const [lon, lat] of polygon[0]!) {
      lonMin = Math.min(lonMin, lon);
      lonMax = Math.max(lonMax, lon);
      latMin = Math.min(latMin, lat);
      latMax = Math.max(latMax, lat);
    }
  }
}
const projection = createProjection({
  lonMin: lonMin - PADDING,
  lonMax: lonMax + PADDING,
  latMax: latMax + PADDING,
});
const height = Math.ceil((latMax - latMin + 2 * PADDING) * projection.scale);

/** Proyecta, quita puntos repetidos, simplifica y aplana un anillo; `null` si queda muy pequeño. */
function prepareRing(ring: Position[], keepSmall: boolean): number[] | null {
  const points: Point[] = [];
  for (const [lon, lat] of ring) {
    const point = project([lat, lon], projection);
    const last = points.at(-1);
    if (!last || last[0] !== point[0] || last[1] !== point[1]) points.push(point);
  }
  // Enteros: una unidad es menos de un píxel del póster y el HTML pesa un tercio menos.
  const simplified: Point[] = [];
  for (const [x, y] of simplifyRing(points, TOLERANCE)) {
    const last = simplified.at(-1);
    const point: Point = [Math.round(x), Math.round(y)];
    if (!last || last[0] !== point[0] || last[1] !== point[1]) simplified.push(point);
  }
  if (simplified.length < 4) return null;
  if (!keepSmall && ringArea(simplified) < MIN_AREA) return null;
  const [first, last] = [simplified[0]!, simplified.at(-1)!];
  const open = first[0] === last[0] && first[1] === last[1] ? simplified.slice(0, -1) : simplified;
  return open.flat();
}

const mapData = {
  source: SOURCE,
  width: 1000,
  height,
  projection,
  departments: departments
    .map((department) => {
      const keepSmall = department.region === 'insular';
      const polygons = department.polygons.flatMap((polygon) => {
        const outer = prepareRing(polygon[0]!, keepSmall);
        if (!outer) return [];
        const holes = polygon
          .slice(1)
          .map((hole) => prepareRing(hole, false))
          .filter((hole): hole is number[] => hole !== null);
        return [[outer, ...holes]];
      });
      return { name: department.name, region: department.region, polygons };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'es')),
};

mkdirSync(dirname(OUT_MAP), { recursive: true });
writeFileSync(OUT_MAP, `${JSON.stringify(mapData)}\n`);
mkdirSync(dirname(OUT_SITES), { recursive: true });
writeFileSync(OUT_SITES, `${JSON.stringify(buildSitesGeoJson(sitios), null, 2)}\n`);

const points = mapData.departments.reduce(
  (sum, department) =>
    sum + department.polygons.flat().reduce((count, ring) => count + ring.length / 2, 0),
  0,
);
console.log(
  `${mapData.departments.length} departamentos, ${points} puntos, ${mapData.width}×${height}; ` +
    `${sitios.length} sitios en ${OUT_SITES}`,
);
