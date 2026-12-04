#!/usr/bin/env node
/**
 * Datos de una zona para los scripts de publicación (spec 014), leídos del mapa de zonas.
 *
 *   node scripts/deploy/zone-info.mjs <zona> <dato>
 *
 * Datos: app (carpeta), static (clave de S3 de los recursos con hash), invalidation (rutas, una por línea),
 * health (ruta de salud), rum (ruta del RUM).
 */
import {
  healthPath,
  invalidationPaths,
  loadZoneMap,
  rumPath,
  staticKeyPrefix,
  zoneNames,
} from '../lib/zones.mjs';

const map = loadZoneMap();
const [zone, field] = process.argv.slice(2);
if (!zoneNames(map).includes(zone)) {
  console.error(`Zona desconocida: ${zone}. Zonas: ${zoneNames(map).join(', ')}`);
  process.exit(1);
}
const values = {
  app: `apps/${zone}`,
  static: staticKeyPrefix(map, zone),
  invalidation: invalidationPaths(map, zone).join('\n'),
  health: healthPath(map, zone),
  rum: rumPath(map, zone),
};
if (!(field in values)) {
  console.error(`Dato desconocido: ${field}. Datos: ${Object.keys(values).join(', ')}`);
  process.exit(1);
}
process.stdout.write(`${values[field]}\n`);
