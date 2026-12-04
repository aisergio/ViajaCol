#!/usr/bin/env node
/**
 * Regenera el mapa `exports` de los paquetes compartidos (spec 014): cada módulo de `src/` (sin pruebas)
 * queda exportado por su ruta. Así la API pública del paquete es explícita y se revisa en cada PR.
 *
 * Uso: node scripts/dev/package-exports.mjs [--check]
 *   --check  no escribe; termina con error si algún mapa no está al día (para el CI).
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');
const PACKAGES = ['shell', 'catalog'];
const CHECK = process.argv.includes('--check');

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

let stale = false;
for (const pkg of PACKAGES) {
  const root = path.join(ROOT, 'packages', pkg);
  const manifest = path.join(root, 'package.json');
  const json = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  const modules = walk(path.join(root, 'src'))
    .map((file) => path.relative(path.join(root, 'src'), file).split(path.sep).join('/'))
    .filter((file) => /\.(ts|tsx)$/.test(file) && !/\.test\./.test(file))
    .sort();
  const exportsMap = Object.fromEntries(
    modules.map((file) => [`./${file.replace(/\.(ts|tsx)$/, '')}`, `./src/${file}`]),
  );
  if (JSON.stringify(exportsMap) === JSON.stringify(json.exports)) continue;
  stale = true;
  if (CHECK) {
    console.error(`packages/${pkg}/package.json: el mapa exports no está al día`);
  } else {
    json.exports = exportsMap;
    fs.writeFileSync(manifest, `${JSON.stringify(json, null, 2)}\n`);
    console.log(`packages/${pkg}: ${modules.length} módulos exportados`);
  }
}
if (CHECK && stale) {
  console.error('Corre: node scripts/dev/package-exports.mjs');
  process.exit(1);
}
