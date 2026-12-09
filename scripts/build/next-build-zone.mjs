#!/usr/bin/env node
/**
 * Compila la app de una zona con prefijo propio en dos fases (spec 014; ADR 0015, «CSS en línea en las
 * zonas con prefijo»):
 *
 *   1. `next build --experimental-build-mode=compile`: Turbopack compila, sin prerenderizar;
 *   2. corrige las url() del CSS en las hojas (`.next/static`) y en los manifiestos que llevan el CSS en
 *      línea (`.next/server`): `url(/ViajaCol/_next/static/…)` → `url(/ViajaCol/<zona>-static/_next/static/…)`;
 *   3. `next build --experimental-build-mode=generate`: prerenderiza (HTML y RSC) y arma la salida
 *      standalone a partir del CSS ya corregido;
 *   4. falla si en `.next` queda alguna url() sin el prefijo de la zona.
 *
 * Por qué: con `experimental.inlineCss`, Turbopack (Next.js 16.4) escribe las url() del CSS como rutas
 * absolutas con el basePath y sin el assetPrefix, y las fuentes de next/font se pedían a la carpeta de web.
 * La corrección va antes del prerender porque el CSS en línea también viaja en el payload RSC como fila
 * `T` con su longitud en bytes: React la calcula en la fase 3 sobre el CSS corregido.
 *
 * Una zona sin assetPrefix (web) se compila con `next build` normal.
 *
 * Uso: node scripts/build/next-build-zone.mjs <zona>
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadZoneMap, zoneNames } from '../lib/zones.mjs';

/** Archivos de texto de la salida de Next.js. */
const TEXT_FILES = /\.(css|js|mjs|cjs|json|html|rsc)$/;
/** Los que se corrigen tras compilar: nunca HTML ni RSC, que llevan longitudes en bytes (filas `T`). */
const COMPILED_FILES = /\.(css|js|mjs|cjs|json)$/;
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Prefijos de las url() que hay que corregir en una zona: los recursos con hash de la zona están bajo
 * `<basePath><assetPrefix>/_next/static/` y Turbopack los escribe bajo `<basePath>/_next/static/`.
 * Devuelve null para la zona por defecto, que no tiene assetPrefix.
 */
export function cssUrlPrefixes(map, zone) {
  const assetPrefix = map.zones[zone]?.assetPrefix;
  if (!assetPrefix) return null;
  return {
    from: `${map.basePath}/_next/static/`,
    to: `${map.basePath}${assetPrefix}/_next/static/`,
  };
}

/** url( seguido de la ruta, con o sin comillas (también escapadas, dentro de una cadena JSON). */
const urlPattern = (prefix) => new RegExp(`url\\((\\\\?["']?)${escape(prefix)}`, 'g');

/** Corrige un texto; devuelve el texto nuevo y cuántas url() cambió. */
export function rewriteCssUrls(text, { from, to }) {
  let count = 0;
  const result = text.replace(urlPattern(from), (_, quote) => {
    count += 1;
    return `url(${quote}${to}`;
  });
  return { text: result, count };
}

/** Archivos de texto bajo una carpeta, sin entrar en `cache` ni `node_modules` ni seguir enlaces. */
export function textFiles(dir, pattern = TEXT_FILES) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) return [];
    if (entry.isDirectory())
      return entry.name === 'cache' || entry.name === 'node_modules'
        ? []
        : textFiles(file, pattern);
    return pattern.test(entry.name) ? [file] : [];
  });
}

/**
 * Fase 2: corrige las hojas (`static`) y los manifiestos con el CSS en línea (`server`) que dejó la
 * compilación. Devuelve cuántas url() cambió en cuántos archivos.
 */
export function fixCompiledCss(distDir, prefixes) {
  let files = 0;
  let urls = 0;
  const compiled = ['static', 'server'].flatMap((dir) =>
    textFiles(path.join(distDir, dir), COMPILED_FILES),
  );
  for (const file of compiled) {
    const original = fs.readFileSync(file, 'utf8');
    const { text, count } = rewriteCssUrls(original, prefixes);
    if (count === 0) continue;
    fs.writeFileSync(file, text);
    files += 1;
    urls += count;
  }
  return { files, urls };
}

/** Fase 4: archivos de `.next` (con la salida standalone) que todavía piden recursos sin el prefijo. */
export function leftoverFiles(distDir, prefixes) {
  const pattern = urlPattern(prefixes.from);
  return textFiles(distDir).filter((file) => {
    pattern.lastIndex = 0;
    return pattern.test(fs.readFileSync(file, 'utf8'));
  });
}

function nextBuild(appDir, mode) {
  const next = path.join(ROOT, 'node_modules', 'next', 'dist', 'bin', 'next');
  const args = [next, 'build', ...(mode ? ['--experimental-build-mode', mode] : [])];
  const { status } = spawnSync(process.execPath, args, { cwd: appDir, stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
}

function main() {
  const map = loadZoneMap();
  const zone = process.argv[2];
  if (!zoneNames(map).includes(zone)) {
    console.error(`Zona desconocida: ${zone}. Zonas: ${zoneNames(map).join(', ')}`);
    process.exit(1);
  }
  const appDir = path.join(ROOT, 'apps', zone);
  const prefixes = cssUrlPrefixes(map, zone);
  if (!prefixes) {
    nextBuild(appDir);
    return;
  }
  const distDir = path.join(appDir, '.next');

  nextBuild(appDir, 'compile');
  const { files, urls } = fixCompiledCss(distDir, prefixes);
  console.log(
    urls > 0
      ? `Zona ${zone}: ${urls} url() del CSS en ${files} archivos → ${prefixes.to}`
      : `Zona ${zone}: el CSS ya pide sus recursos bajo ${prefixes.to} (¿Next.js ya aplica el assetPrefix? Este paso se puede quitar)`,
  );
  nextBuild(appDir, 'generate');

  const leftovers = leftoverFiles(distDir, prefixes);
  if (leftovers.length > 0) {
    console.error(
      `Zona ${zone}: ${leftovers.length} archivos de .next piden recursos bajo ${prefixes.from} y no bajo ${prefixes.to}:`,
    );
    for (const file of leftovers.slice(0, 10)) console.error(`  ${path.relative(appDir, file)}`);
    process.exit(1);
  }
}

const isMain = process.argv[1]?.replaceAll('\\', '/').endsWith('scripts/build/next-build-zone.mjs');
if (isMain) main();
