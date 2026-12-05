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
    for (const name of ['publish-zone.sh', 'rollback.sh', 'smoke.sh']) {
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
