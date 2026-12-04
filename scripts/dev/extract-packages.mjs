#!/usr/bin/env node
/**
 * Codemod de la spec 014 (T010): mueve el shell y el catálogo de apps/web a sus paquetes y reescribe las
 * importaciones, sin cambiar el comportamiento.
 *
 * - Dentro de un paquete, las importaciones quedan relativas.
 * - Desde una app (u otro paquete), apuntan a `@viajacol/<paquete>/<módulo>`.
 * - El mapa `exports` de cada paquete se genera con todos sus módulos (la API pública es explícita).
 * - Al final informa las importaciones de un paquete que siguen apuntando a código de una app: son los
 *   acoplamientos que hay que romper a mano (T011).
 *
 * Uso: node scripts/dev/extract-packages.mjs [--dry-run]
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');
const WEB = path.join(ROOT, 'apps/web');
const WEB_SRC = path.join(WEB, 'src');
const DRY_RUN = process.argv.includes('--dry-run');

/** [origen en apps/web/src, paquete, destino en packages/<paquete>/src]. Las carpetas se mueven enteras. */
const PLAN = [
  ['components/layout', 'shell', 'components/layout'],
  ['components/IntentLink.tsx', 'shell', 'components/IntentLink.tsx'],
  ['components/providers', 'shell', 'components/providers'],
  ['features/language', 'shell', 'features/language'],
  ['features/navigation', 'shell', 'features/navigation'],
  ['features/search', 'shell', 'features/search'],
  ['features/theme', 'shell', 'features/theme'],
  ['features/web-vitals', 'shell', 'features/web-vitals'],
  ['features/account/model/session.ts', 'shell', 'features/account/model/session.ts'],
  ['features/account/model/session.test.ts', 'shell', 'features/account/model/session.test.ts'],
  ['features/account/model/accountStore.ts', 'shell', 'features/account/model/accountStore.ts'],
  ['features/account/view/AccountEntry.tsx', 'shell', 'features/account/view/AccountEntry.tsx'],
  ['features/account/view/AccountMenu.tsx', 'shell', 'features/account/view/AccountMenu.tsx'],
  ['features/account/view/SignInLink.tsx', 'shell', 'features/account/view/SignInLink.tsx'],
  [
    'features/account/viewmodel/useAccountMenuViewModel.ts',
    'shell',
    'features/account/viewmodel/useAccountMenuViewModel.ts',
  ],
  [
    'features/account/viewmodel/useAccountMenuViewModel.test.ts',
    'shell',
    'features/account/viewmodel/useAccountMenuViewModel.test.ts',
  ],
  ['i18n/routing.ts', 'shell', 'i18n/routing.ts'],
  ['i18n/navigation.ts', 'shell', 'i18n/navigation.ts'],
  ['i18n/locale.ts', 'shell', 'i18n/locale.ts'],
  ['i18n/metadata.ts', 'shell', 'i18n/metadata.ts'],
  ['i18n/clientMessages.ts', 'shell', 'i18n/clientMessages.ts'],
  ['i18n/clientMessages.test.ts', 'shell', 'i18n/clientMessages.test.ts'],
  ['i18n/FullMessagesLayout.tsx', 'shell', 'i18n/FullMessagesLayout.tsx'],
  ['lib/dates.ts', 'shell', 'lib/dates.ts'],
  ['lib/dates.test.ts', 'shell', 'lib/dates.test.ts'],
  ['lib/image-loader.ts', 'shell', 'lib/image-loader.ts'],
  ['lib/image-loader.test.ts', 'shell', 'lib/image-loader.test.ts'],
  ['lib/normalize-text.ts', 'shell', 'lib/normalize-text.ts'],
  ['domain/web-vitals.ts', 'shell', 'domain/web-vitals.ts'],
  ['domain/web-vitals.test.ts', 'shell', 'domain/web-vitals.test.ts'],
  ['components/catalog', 'catalog', 'components/catalog'],
  ['features/catalog-filters', 'catalog', 'features/catalog-filters'],
  ['features/add-to-trip', 'catalog', 'features/add-to-trip'],
  ['features/trip-draft/model', 'catalog', 'features/trip-draft/model'],
];

/** Archivos que se quedan en la app aunque su carpeta se mueva (dependen de herramientas del build). */
const KEEP = new Set(['components/catalog/og-image.tsx']);

const SOURCE = /\.(ts|tsx|mts|mjs)$/;
const posix = (value) => value.split(path.sep).join('/');

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : walk(full);
    return [full];
  });
}

// 1) Movimientos: archivo de origen → archivo de destino.
const moves = new Map();
for (const [from, pkg, to] of PLAN) {
  const source = path.join(WEB_SRC, from);
  const target = path.join(ROOT, 'packages', pkg, 'src', to);
  if (!fs.existsSync(source)) throw new Error(`No existe ${posix(path.relative(ROOT, source))}`);
  if (fs.statSync(source).isDirectory()) {
    for (const file of walk(source)) {
      const relative = posix(path.relative(WEB_SRC, file));
      if (KEEP.has(relative)) continue;
      moves.set(file, path.join(target, path.relative(source, file)));
    }
  } else if (!KEEP.has(from)) {
    moves.set(source, target);
  }
}

const packageOf = (file) => {
  const relative = posix(path.relative(path.join(ROOT, 'packages'), file));
  return relative.startsWith('..') ? null : relative.split('/')[0];
};
const packageSrc = (pkg) => path.join(ROOT, 'packages', pkg, 'src');

function resolveSpecifier(fromFile, specifier) {
  let base;
  if (specifier.startsWith('@/')) base = path.join(WEB_SRC, specifier.slice(2));
  else if (specifier.startsWith('.')) base = path.resolve(path.dirname(fromFile), specifier);
  else return null;
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, 'index.ts'),
    path.join(base, 'index.tsx'),
  ];
  return candidates.find((file) => fs.existsSync(file) && fs.statSync(file).isFile()) ?? undefined;
}

const withoutExtension = (file) => file.replace(/\.(ts|tsx)$/, '');
function relativeSpecifier(fromFile, toFile) {
  let relative = posix(path.relative(path.dirname(fromFile), withoutExtension(toFile)));
  if (!relative.startsWith('.')) relative = `./${relative}`;
  return relative;
}

// 2) Archivos que se revisan: todo el código de apps/web y de los paquetes.
const scanned = [
  ...walk(WEB_SRC),
  ...walk(path.join(WEB, 'tests')),
  ...walk(path.join(WEB, 'e2e')),
  ...walk(path.join(ROOT, 'packages')).filter((file) => file.includes(`${path.sep}src${path.sep}`)),
].filter((file) => SOURCE.test(file));

const SPECIFIER =
  /(\bfrom\s+|\bimport\s*\(\s*|\bimport\s+|\bvi\.mock\(\s*|\brequire\(\s*)(['"])([^'"\n]+)\2/g;
const exportsUsed = new Map();
const couplings = [];
const rewritten = new Map();

for (const file of scanned) {
  const newFile = moves.get(file) ?? file;
  const original = fs.readFileSync(file, 'utf8');
  const filePkg = packageOf(newFile);
  const next = original.replace(SPECIFIER, (match, lead, quote, specifier) => {
    const target = resolveSpecifier(file, specifier);
    if (!target) return match;
    const newTarget = moves.get(target) ?? target;
    if (newTarget === target && newFile === file) return match;
    const targetPkg = packageOf(newTarget);
    let replacement;
    if (targetPkg && targetPkg === filePkg) {
      replacement = relativeSpecifier(newFile, newTarget);
    } else if (targetPkg) {
      const subpath = posix(path.relative(packageSrc(targetPkg), withoutExtension(newTarget)));
      replacement = `@viajacol/${targetPkg}/${subpath}`;
      if (!exportsUsed.has(targetPkg)) exportsUsed.set(targetPkg, new Set());
      exportsUsed.get(targetPkg).add(subpath);
    } else if (filePkg) {
      // Un archivo de paquete que importa código de una app: el setup de pruebas tiene su copia; el resto
      // es un acoplamiento para romper a mano.
      if (posix(path.relative(ROOT, target)) === 'apps/web/vitest.setup.ts') {
        replacement = relativeSpecifier(
          newFile,
          path.join(ROOT, 'packages', filePkg, 'vitest.setup'),
        );
      } else {
        couplings.push(
          `${posix(path.relative(ROOT, newFile))} → ${posix(path.relative(ROOT, target))}`,
        );
        return match;
      }
    } else {
      return match;
    }
    return `${lead}${quote}${replacement}${quote}`;
  });
  if (next !== original || newFile !== file) rewritten.set(file, { newFile, content: next });
}

// 3) Mover con git (conserva la historia) y escribir el contenido nuevo.
for (const [from, to] of moves) {
  if (DRY_RUN) continue;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  execFileSync('git', ['mv', from, to], { cwd: ROOT });
}
for (const { newFile, content } of rewritten.values()) {
  if (!DRY_RUN) fs.writeFileSync(newFile, content);
}

// 4) Mapa de exportaciones: todos los módulos del paquete, sin las pruebas.
for (const pkg of ['shell', 'catalog']) {
  const manifest = path.join(ROOT, 'packages', pkg, 'package.json');
  const json = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  const modules = (DRY_RUN ? [...moves.values()] : walk(packageSrc(pkg)))
    .filter((file) => packageOf(file) === pkg && /\.(ts|tsx)$/.test(file) && !/\.test\./.test(file))
    .map((file) => posix(path.relative(packageSrc(pkg), file)))
    .sort();
  json.exports = Object.fromEntries(
    modules.map((file) => [`./${withoutExtension(file)}`, `./src/${file}`]),
  );
  if (!DRY_RUN) fs.writeFileSync(manifest, `${JSON.stringify(json, null, 2)}\n`);
  const used = [...(exportsUsed.get(pkg) ?? [])].length;
  console.log(`${pkg}: ${modules.length} módulos exportados (${used} usados desde fuera)`);
}

console.log(`${moves.size} archivos movidos · ${rewritten.size} archivos reescritos`);
if (couplings.length > 0) {
  console.log(`\nAcoplamientos por romper a mano (${couplings.length}):`);
  for (const line of couplings) console.log(`  ${line}`);
}
