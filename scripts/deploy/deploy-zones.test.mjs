import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';

// deploy-zones.sh publica o restaura las zonas una tras otra en el único runner de CodeBuild de la
// ejecución (spec 015, evidencia). Aquí corre con scripts falsos en lugar de publish-zone.sh, rollback.sh y
// smoke.sh: anotan cada llamada en un registro y fallan (o se cuelgan) con la zona que se les pida.
const DRIVER = path.join(import.meta.dirname, 'deploy-zones.sh');
const ZONES = '["web","eventos","guias"]';

// En Windows, `bash` suele ser el de WSL, que no ve estas rutas: se usa el de Git for Windows.
function findBash() {
  if (process.platform !== 'win32') return 'bash';
  const candidates = [process.env.GIT_BASH, 'C:\\Program Files\\Git\\bin\\bash.exe'];
  return candidates.find((file) => file && fs.existsSync(file)) ?? null;
}
const BASH = findBash();

const STUBS = {
  'publish-zone.sh': [
    'echo "publicar $1" >> "$LOG"',
    'if [ "$1" = "${SLOW:-}" ]; then sleep 30; fi',
    '[ "$1" != "${FAIL_PUBLISH:-}" ]',
  ],
  'rollback.sh': [
    'echo "restaurar $1 objetivo=${TARGET_VERSION:-}" >> "$LOG"',
    '[ "$1" != "${FAIL_RESTORE:-}" ] || exit 1',
    'echo "commit-de-$1" > "$COMMIT_FILE"',
  ],
  'smoke.sh': [
    'echo "humo $1 version=${EXPECTED_VERSION:-} url=${FUNCTION_URL:-}" >> "$LOG"',
    '[ "$1" != "${FAIL_SMOKE:-}" ]',
  ],
};

let dir;
let runs = 0;

function run(action, zones, env = {}) {
  runs += 1;
  const log = path.join(dir, `registro-${runs}.txt`);
  const summary = path.join(dir, `resumen-${runs}.md`);
  fs.writeFileSync(log, '');
  const result = spawnSync(BASH, [DRIVER, action, zones], {
    encoding: 'utf8',
    timeout: 60_000,
    // Las variables de Actions de la propia CI (el intento, el resumen) no deben llegar al script.
    env: {
      ...process.env,
      DEPLOY_SCRIPTS_DIR: path.join(dir, 'scripts'),
      LOG: log,
      GITHUB_STEP_SUMMARY: summary,
      GITHUB_RUN_ATTEMPT: '1',
      COMMIT: 'abc1234',
      TARGET_VERSION: '',
      ZONES_BUDGET: '',
      WEB_FUNCTION_URL: 'https://funcion-web.invalid/',
      ...env,
    },
  });
  const read = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');
  return {
    status: result.status,
    output: `${result.stdout}${result.stderr}`,
    calls: read(log).split('\n').filter(Boolean),
    summary: read(summary),
  };
}

describe(
  'deploy-zones.sh (zonas una tras otra en un solo runner)',
  { skip: !BASH && 'sin bash' },
  () => {
    before(() => {
      dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-zones-'));
      fs.mkdirSync(path.join(dir, 'scripts'));
      for (const [name, lines] of Object.entries(STUBS)) {
        fs.writeFileSync(
          path.join(dir, 'scripts', name),
          `#!/usr/bin/env bash\n${lines.join('\n')}\n`,
        );
      }
    });
    after(() => fs.rmSync(dir, { recursive: true, force: true }));

    it('publica cada zona en el orden de la lista, cada una con su prueba de humo', () => {
      const result = run('publicar', ZONES);
      assert.equal(result.status, 0, result.output);
      assert.deepEqual(result.calls, [
        'publicar web',
        'humo web version=abc1234 url=https://funcion-web.invalid/',
        'publicar eventos',
        'humo eventos version=abc1234 url=',
        'publicar guias',
        'humo guias version=abc1234 url=',
      ]);
      assert.match(result.summary, /\| web \| ✅ publicada, con la prueba de humo superada \|/);
      assert.match(result.summary, /\| guias \| ✅ publicada/);
    });

    it('si falla la publicación de una zona, publica las demás y termina con error (FR-021)', () => {
      const result = run('publicar', ZONES, { FAIL_PUBLISH: 'eventos' });
      assert.equal(result.status, 1, result.output);
      assert.ok(
        !result.calls.some((call) => call.startsWith('humo eventos')),
        'probó una zona sin publicar',
      );
      assert.ok(
        result.calls.includes('publicar guias') &&
          result.calls.some((c) => c.startsWith('humo guias')),
      );
      assert.match(result.summary, /\| eventos \| ❌ falló la publicación \|/);
      assert.match(result.output, /::error::Zona eventos: falló la publicación/);
    });

    it('si falla la prueba de humo de una zona, sigue con las demás', () => {
      const result = run('publicar', ZONES, { FAIL_SMOKE: 'web' });
      assert.equal(result.status, 1, result.output);
      assert.equal(result.calls.length, 6);
      assert.match(result.summary, /\| web \| ❌ falló la prueba de humo \|/);
      assert.match(result.summary, /\| eventos \| ✅/);
    });

    it('una zona colgada solo gasta su parte del tiempo y las demás siguen', () => {
      const started = Date.now();
      const result = run('publicar', ZONES, { SLOW: 'eventos', ZONES_BUDGET: '6' });
      assert.equal(result.status, 1, result.output);
      assert.ok(Date.now() - started < 25_000, 'esperó a la zona colgada');
      assert.match(result.summary, /\| eventos \| ⏱️ sin tiempo en la publicación \|/);
      assert.ok(result.calls.includes('publicar guias'));
    });

    it('restaura cada zona y prueba el commit que quedó en el alias', () => {
      const result = run('restaurar', '["eventos","guias"]', { TARGET_VERSION: '3' });
      assert.equal(result.status, 0, result.output);
      assert.deepEqual(result.calls, [
        'restaurar eventos objetivo=3',
        'humo eventos version=commit-de-eventos url=',
        'restaurar guias objetivo=3',
        'humo guias version=commit-de-guias url=',
      ]);
      assert.match(result.summary, /\| guias \| ✅ restaurada/);
    });

    it('si falla una restauración, restaura las demás', () => {
      const result = run('restaurar', ZONES, { FAIL_RESTORE: 'web' });
      assert.equal(result.status, 1, result.output);
      assert.ok(!result.calls.some((call) => call.startsWith('humo web')));
      assert.ok(result.calls.includes('humo guias version=commit-de-guias url='));
      assert.match(result.summary, /\| web \| ❌ falló la restauración \|/);
    });

    it('no repite una restauración sin versión, pero sí una con versión o una publicación', () => {
      const again = run('restaurar', ZONES, { GITHUB_RUN_ATTEMPT: '2' });
      assert.equal(again.status, 2, again.output);
      assert.deepEqual(again.calls, []);
      assert.match(again.output, /No se repite una restauración sin versión/);
      const toVersion = run('restaurar', '["guias"]', {
        GITHUB_RUN_ATTEMPT: '2',
        TARGET_VERSION: '1',
      });
      assert.equal(toVersion.status, 0, toVersion.output);
      assert.equal(run('publicar', ZONES, { GITHUB_RUN_ATTEMPT: '2' }).status, 0);
    });

    it('sin zonas no llama a nadie', () => {
      // «[ ]» y no «[]»: el bash de Git for Windows lanzado desde Node expande los argumentos como comodines y
      // se cae con «[]». En Linux da igual: los dos son el arreglo vacío.
      const result = run('publicar', '[ ]');
      assert.equal(result.status, 0, result.output);
      assert.deepEqual(result.calls, []);
    });

    it('rechaza una acción, una lista o un nombre de zona inválidos sin llamar a nadie', () => {
      for (const [action, zones] of [
        ['borrar', ZONES],
        ['publicar', 'web'],
        ['publicar', '["../web"]'],
        ['publicar', ''],
      ]) {
        const result = run(action, zones);
        assert.equal(result.status, 2, `${action} ${zones}: ${result.output}`);
        assert.deepEqual(result.calls, []);
      }
      assert.equal(run('publicar', ZONES, { COMMIT: '' }).status, 2);
    });
  },
);
