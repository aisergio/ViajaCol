import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { describe, it } from 'node:test';
import { ROOT, loadZoneMap, zonesForFiles } from '../lib/zones.mjs';

const map = loadZoneMap();
const cli = (...args) =>
  JSON.parse(
    execFileSync(process.execPath, [path.join(ROOT, 'scripts/deploy/changed-zones.mjs'), ...args], {
      encoding: 'utf8',
    }),
  );

describe('zonas que publica un cambio (contracts/zonas.md § Pipeline)', () => {
  it('un cambio solo en una app publica solo esa zona', () => {
    assert.deepEqual(zonesForFiles(map, ['apps/eventos/src/app/[locale]/calendario/page.tsx']), [
      'eventos',
    ]);
    assert.deepEqual(
      zonesForFiles(map, ['apps/web/src/app/[locale]/page.tsx', 'apps/web/e2e/portada.spec.ts']),
      ['web'],
    );
    // La zona del equipo nuevo (spec 015): su app publica solo guías, sin tocar web ni eventos.
    assert.deepEqual(zonesForFiles(map, ['apps/guias/src/content/guides.ts']), ['guias']);
  });

  it('cambios en dos apps publican las dos, en el orden del mapa', () => {
    assert.deepEqual(zonesForFiles(map, ['apps/eventos/a.ts', 'apps/web/b.ts']), [
      'web',
      'eventos',
    ]);
  });

  it('el código compartido y la publicación misma publican todas las zonas', () => {
    for (const file of [
      'packages/shell/src/components/ZoneLink.tsx',
      'packages/contracts/zones.json',
      'package.json',
      'package-lock.json',
      'scripts/build/next-build-zone.mjs',
      'scripts/deploy/publish-zone.sh',
      'scripts/lib/zones.mjs',
      '.github/workflows/deploy.yml',
    ]) {
      assert.deepEqual(zonesForFiles(map, [file]), ['web', 'eventos', 'guias'], file);
    }
  });

  it('documentación, specs e infraestructura no publican nada', () => {
    assert.deepEqual(
      zonesForFiles(map, [
        'specs/014-microfrontends/spec.md',
        'docs/adr/x.md',
        'infra/live/cdn.tf',
      ]),
      [],
    );
  });

  it('acepta rutas con barras de Windows', () => {
    const windows = ['apps', 'eventos', 'src', 'x.ts'].join(String.fromCharCode(92));
    assert.deepEqual(zonesForFiles(map, [windows]), ['eventos']);
  });
});

describe('línea de comandos', () => {
  it('--all y --zone todas devuelven todas; --zone una devuelve esa', () => {
    assert.deepEqual(cli('--all'), ['web', 'eventos', 'guias']);
    assert.deepEqual(cli('--zone', 'todas'), ['web', 'eventos', 'guias']);
    assert.deepEqual(cli('--zone', 'eventos'), ['eventos']);
    assert.deepEqual(cli('--zone', 'guias'), ['guias']);
  });

  it('una base inexistente o vacía publica todas (lo seguro)', () => {
    assert.deepEqual(cli('0000000000000000000000000000000000000000', 'HEAD'), [
      'web',
      'eventos',
      'guias',
    ]);
    assert.deepEqual(cli('no-existe-este-commit', 'HEAD'), ['web', 'eventos', 'guias']);
  });

  it('una zona desconocida falla', () => {
    assert.throws(() => cli('--zone', 'pasaporte'));
  });
});
