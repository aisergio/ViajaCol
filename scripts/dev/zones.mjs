#!/usr/bin/env node
/**
 * Arranca todas las zonas y el enrutador local con un solo comando (spec 014, FR-025).
 *
 *   node scripts/dev/zones.mjs dev   [--port 3030]   next dev de cada zona + enrutador
 *   node scripts/dev/zones.mjs start [--port 3030]   next start de cada zona (antes: npm run build:zones)
 *
 * Cada app escucha en el puerto de su zona en packages/contracts/zones.json; el enrutador reparte en el
 * puerto pedido, como CloudFront en producción. Ctrl+C detiene todo.
 */
import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { ROOT, loadZoneMap, localPort, zoneNames } from '../lib/zones.mjs';
import { createZoneRouter } from './zone-router.mjs';

const mode = process.argv[2];
if (mode !== 'dev' && mode !== 'start') {
  console.error('Uso: node scripts/dev/zones.mjs dev|start [--port 3030]');
  process.exit(1);
}
const index = process.argv.indexOf('--port');
const port = index > 0 ? Number(process.argv[index + 1]) : 3030;
const map = loadZoneMap();
const next = path.join(ROOT, 'node_modules', 'next', 'dist', 'bin', 'next');
const children = [];

function waitForPort(target, timeoutMs = 180_000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const socket = net.connect(target, '127.0.0.1');
      socket.once('connect', () => {
        socket.end();
        resolve();
      });
      socket.once('error', () => {
        socket.destroy();
        if (Date.now() - started > timeoutMs)
          reject(new Error(`Nada escucha en el puerto ${target}`));
        else setTimeout(attempt, 500);
      });
    };
    attempt();
  });
}

function stopAll(code = 0) {
  for (const child of children) if (!child.killed) child.kill();
  process.exit(code);
}
process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));

for (const zone of zoneNames(map)) {
  const zonePort = localPort(map.zones[zone].devPort);
  const env = { ...process.env, PORT: String(zonePort) };
  // La zona web pide las fechas de las fiestas al contrato público, aquí a través del enrutador.
  if (zone === 'web' && !env.FIESTAS_API_URL)
    env.FIESTAS_API_URL = `http://localhost:${port}${map.basePath}/api/fiestas`;
  // El asistente (spec 012) usa el proveedor simulado en local y en el E2E: nunca llama a un modelo real.
  if (zone === 'web' && !env.ASSISTANT_PROVIDER) env.ASSISTANT_PROVIDER = 'simulado';
  // Límites holgados en local: el E2E hace varias preguntas seguidas desde la misma IP.
  if (zone === 'web' && !env.ASSISTANT_LIMITS) env.ASSISTANT_LIMITS = '100,1000,10000';
  const child = spawn(process.execPath, [next, mode, '--port', String(zonePort)], {
    cwd: path.join(ROOT, 'apps', zone),
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const label = `[${zone}]`;
  child.stdout.on('data', (data) => process.stdout.write(`${label} ${data}`));
  child.stderr.on('data', (data) => process.stderr.write(`${label} ${data}`));
  child.on('exit', (code) => {
    console.error(`${label} terminó con código ${code}`);
    stopAll(code ?? 1);
  });
  children.push(child);
}

await Promise.all(zoneNames(map).map((zone) => waitForPort(localPort(map.zones[zone].devPort))));
createZoneRouter({ map }).listen(port, () => {
  console.log(
    `Zonas listas: http://localhost:${port}${map.basePath} (${zoneNames(map).join(', ')})`,
  );
});
