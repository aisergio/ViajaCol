#!/usr/bin/env node
/**
 * Resumen de cobertura por zona y paquete para el resumen del job de CI (spec 014). Lee el
 * `coverage-summary.json` que deja `vitest --coverage` en cada workspace.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');
const WORKSPACES = [
  'apps/web',
  'apps/eventos',
  'apps/guias',
  'packages/shell',
  'packages/catalog',
  'packages/contracts',
];

const rows = [];
for (const workspace of WORKSPACES) {
  const file = path.join(ROOT, workspace, 'coverage', 'coverage-summary.json');
  if (!fs.existsSync(file)) continue;
  const { total } = JSON.parse(fs.readFileSync(file, 'utf8'));
  rows.push(
    `| ${workspace} | ${total.lines.pct} % | ${total.branches.pct} % | ${total.functions.pct} % |`,
  );
}
const markdown = [
  '### Cobertura por zona y paquete',
  '',
  '| Workspace | Líneas | Ramas | Funciones |',
  '|---|---|---|---|',
  ...rows,
  '',
].join('\n');
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
else process.stdout.write(markdown);
