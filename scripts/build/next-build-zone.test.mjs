import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { ROOT, loadZoneMap, zoneNames } from '../lib/zones.mjs';
import {
  cssUrlPrefixes,
  fixCompiledCss,
  leftoverFiles,
  rewriteCssUrls,
} from './next-build-zone.mjs';

// Build en dos fases de las zonas con prefijo (ADR 0015, «CSS en línea en las zonas con prefijo»): con
// `inlineCss`, Turbopack escribe las url() del CSS sin el assetPrefix y las fuentes salían de web.
const map = loadZoneMap();
const eventos = cssUrlPrefixes(map, 'eventos');
const font = 'media/5f7025a340c0f0da-s.p.27fa3ydrbgk29.woff2';

function distDir(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'next-build-zone-'));
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), content);
  }
  return dir;
}

describe('prefijos de las url() por zona', () => {
  it('la zona por defecto no tiene nada que corregir', () => {
    assert.equal(cssUrlPrefixes(map, 'web'), null);
  });

  it('cada zona con prefijo pasa de la carpeta de web a la suya', () => {
    assert.deepEqual(eventos, {
      from: '/ViajaCol/_next/static/',
      to: '/ViajaCol/eventos-static/_next/static/',
    });
    assert.equal(cssUrlPrefixes(map, 'guias').to, '/ViajaCol/guias-static/_next/static/');
  });
});

describe('rewriteCssUrls', () => {
  it('corrige las url() de Turbopack, con o sin comillas y dentro de una cadena JSON', () => {
    const css = [
      `src:url(/ViajaCol/_next/static/${font})format("woff2")`,
      `src:url("/ViajaCol/_next/static/${font}")`,
      `src:url('/ViajaCol/_next/static/${font}')`,
      `"content":"src:url(\\"/ViajaCol/_next/static/${font}\\")"`,
    ].join('\n');
    const { text, count } = rewriteCssUrls(css, eventos);
    assert.equal(count, 4);
    assert.equal(text.split('/ViajaCol/eventos-static/_next/static/media/').length - 1, 4);
    assert.ok(!text.includes('url(/ViajaCol/_next/'));
    assert.ok(text.includes(`url(\\"/ViajaCol/eventos-static/_next/static/${font}\\")`));
  });

  it('es idempotente y no toca otras rutas', () => {
    const untouched = [
      `url(/ViajaCol/eventos-static/_next/static/${font})`,
      `url(../${font})`,
      'url(/ViajaCol/media/sitios/cocora-480.webp)',
      '<script src="/ViajaCol/_next/static/chunks/a.js"></script>',
    ].join('\n');
    assert.deepEqual(rewriteCssUrls(untouched, eventos), { text: untouched, count: 0 });
  });
});

describe('fixCompiledCss y leftoverFiles', () => {
  it('corrige las hojas y los manifiestos, y nunca el HTML, el RSC, la caché ni node_modules', () => {
    const bad = `url(/ViajaCol/_next/static/${font})`;
    const dir = distDir({
      'static/chunks/a.css': `@font-face{src:${bad}format("woff2")}`,
      'server/app/[locale]/fiestas/page_client-reference-manifest.js': `globalThis.m={"content":"${bad}"}`,
      'server/app/es/fiestas.rsc': `6:T2a,${bad}`,
      'server/app/es/fiestas.html': `<style>${bad}</style>`,
      'cache/a.css': bad,
      'standalone/node_modules/x/a.css': bad,
    });
    assert.deepEqual(fixCompiledCss(dir, eventos), { files: 2, urls: 2 });
    const read = (name) => fs.readFileSync(path.join(dir, name), 'utf8');
    assert.ok(read('static/chunks/a.css').includes('url(/ViajaCol/eventos-static/_next/static/'));
    assert.equal(read('server/app/es/fiestas.rsc'), `6:T2a,${bad}`);
    assert.equal(read('cache/a.css'), bad);

    // Lo que quedó sin prefijo fuera de la caché y de node_modules es justo lo que la fase 4 rechaza.
    const leftovers = leftoverFiles(dir, eventos).map((file) => path.relative(dir, file));
    assert.deepEqual(leftovers.map((file) => file.split(path.sep).join('/')).sort(), [
      'server/app/es/fiestas.html',
      'server/app/es/fiestas.rsc',
    ]);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe('cada zona con prefijo compila en dos fases', () => {
  for (const zone of zoneNames(map).filter((name) => map.zones[name].assetPrefix)) {
    it(`apps/${zone} usa scripts/build/next-build-zone.mjs`, () => {
      const pkg = JSON.parse(
        fs.readFileSync(path.join(ROOT, 'apps', zone, 'package.json'), 'utf8'),
      );
      assert.equal(pkg.scripts.build, `node ../../scripts/build/next-build-zone.mjs ${zone}`);
    });
  }
});
