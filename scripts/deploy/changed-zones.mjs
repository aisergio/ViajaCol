#!/usr/bin/env node
/**
 * Zonas que publica un cambio (spec 014, FR-019). Imprime un arreglo JSON para la matriz de `deploy.yml`.
 *
 *   node scripts/deploy/changed-zones.mjs <base> <head>   compara dos commits
 *   node scripts/deploy/changed-zones.mjs --all            todas las zonas
 *   node scripts/deploy/changed-zones.mjs --zone eventos   una zona (ejecución manual)
 *
 * Si `base` no existe (rama nueva, historia reescrita o el primer push), publica todas: es lo seguro.
 */
import { execFileSync } from 'node:child_process';
import { ROOT, loadZoneMap, zoneNames, zonesForFiles } from '../lib/zones.mjs';

const map = loadZoneMap();
const args = process.argv.slice(2);

function changedFiles(base, head) {
  try {
    return execFileSync('git', ['diff', '--name-only', `${base}...${head}`], {
      cwd: ROOT,
      encoding: 'utf8',
    })
      .split('\n')
      .filter(Boolean);
  } catch {
    return null;
  }
}

let zones;
if (args[0] === '--all') zones = zoneNames(map);
else if (args[0] === '--zone') {
  const zone = args[1];
  if (zone === 'todas') zones = zoneNames(map);
  else if (zoneNames(map).includes(zone)) zones = [zone];
  else {
    console.error(`Zona desconocida: ${zone}. Zonas: ${zoneNames(map).join(', ')}`);
    process.exit(1);
  }
} else {
  const [base, head = 'HEAD'] = args;
  const files = !base || /^0+$/.test(base) ? null : changedFiles(base, head);
  zones = files ? zonesForFiles(map, files) : zoneNames(map);
}
process.stdout.write(`${JSON.stringify(zones)}\n`);
