import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

// El runner de CodeBuild corre en Lambda, que no tiene /dev/fd: ahí la sustitución de procesos de bash
// falla («/dev/fd/63: No such file or directory») aunque funcione en GitHub y en el PC. Así se cayó la
// primera publicación de eventos del corte de la spec 014.
const DIR = import.meta.dirname;

function shellScripts(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return shellScripts(file);
    return entry.name.endsWith('.sh') ? [file] : [];
  });
}

describe('scripts que corren en el runner de CodeBuild', () => {
  const scripts = shellScripts(DIR);

  it('encuentra los scripts de publicación y restauración', () => {
    for (const name of ['deploy-zones.sh', 'publish-zone.sh', 'rollback.sh', 'smoke.sh']) {
      assert.ok(
        scripts.some((file) => path.basename(file) === name),
        `falta ${name}`,
      );
    }
  });

  for (const file of scripts) {
    it(`${path.relative(DIR, file)} no usa sustitución de procesos`, () => {
      const offending = fs
        .readFileSync(file, 'utf8')
        .split('\n')
        .map((line, index) => `${index + 1}: ${line.trim()}`)
        .filter((entry) => {
          const code = entry.slice(entry.indexOf(':') + 2);
          return !code.startsWith('#') && /[<>]\(/.test(code);
        });
      assert.deepEqual(
        offending,
        [],
        'el runner de CodeBuild no tiene /dev/fd: guarda la salida en una variable o en un archivo',
      );
    });
  }
});

// La cuota «Concurrently running builds for ARM Lambda/2GB» de la cuenta es 2, y con cómputo Lambda
// CodeBuild rechaza (400) el aviso de un runner de más, que GitHub no reenvía: ese job se queda en cola sin
// runner. GitHub avisa de todos los jobs de una matriz al crearla, también con max-parallel. Por eso cada
// job de CodeBuild es uno solo y recorre las zonas con deploy-zones.sh (spec 015, evidencia).
describe('jobs de CodeBuild en deploy.yml', () => {
  const workflow = fs.readFileSync(path.join(DIR, '../../.github/workflows/deploy.yml'), 'utf8');
  const jobs = new Map();
  let current = null;
  for (const line of workflow.slice(workflow.indexOf('\njobs:\n')).split('\n').slice(2)) {
    const start = /^ {2}([A-Za-z][\w-]*):\s*$/.exec(line);
    if (start) jobs.set((current = start[1]), []);
    else if (current) jobs.get(current).push(line);
  }
  const codebuild = [...jobs].filter(([, lines]) =>
    lines.some((line) => line.includes('codebuild-')),
  );

  it('los jobs que corren en CodeBuild son publicar y restaurar', () => {
    assert.deepEqual(
      codebuild.map(([name]) => name),
      ['publicar', 'restaurar'],
    );
  });

  for (const [name, lines] of codebuild) {
    it(`${name} es un solo job (sin matriz) con su propia etiqueta`, () => {
      assert.ok(
        !lines.some((line) => /^\s+(strategy|matrix):/.test(line)),
        `${name} tiene una matriz`,
      );
      assert.ok(lines.includes(`      - ${name}`), `${name} no tiene la etiqueta propia «${name}»`);
      assert.ok(
        lines.some((line) => line.includes(`bash scripts/deploy/deploy-zones.sh ${name} `)),
        `${name} no recorre las zonas con deploy-zones.sh`,
      );
    });
  }
});
