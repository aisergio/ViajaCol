#!/usr/bin/env node
/**
 * Enrutador local de las zonas (spec 014, research D-12). Reparte cada petición a la app de su zona con el
 * mismo mapa de zonas (y la misma regla de prefijo) que CloudFront en producción, así ninguna app conoce
 * a las otras. Sin dependencias: node:http y node:net. Pasa el Host original, transmite los cuerpos y
 * reenvía las conexiones WebSocket (la recarga en caliente de `next dev`).
 *
 * Uso: node scripts/dev/zone-router.mjs [--port 3030]
 */
import http from 'node:http';
import net from 'node:net';
import { loadZoneMap, localPort, zoneForPath } from '../lib/zones.mjs';

/**
 * Zona y puerto de una ruta. Las rutas fuera del sitio van a la zona por defecto (su 404). El puerto del
 * mapa solo se acepta en el rango local (3100-3999); `ports` permite fijarlo en las pruebas.
 */
export function targetFor(map, url, ports = {}) {
  const zone = zoneForPath(map, url ?? '/') ?? map.defaultZone;
  return { zone, port: ports[zone] ?? localPort(map.zones[zone].devPort) };
}

export function createZoneRouter({ map = loadZoneMap(), ports = {}, host = '127.0.0.1' } = {}) {
  const server = http.createServer((req, res) => {
    const { zone, port } = targetFor(map, req.url, ports);
    const upstream = http.request(
      { host, port, method: req.method, path: req.url, headers: req.headers },
      (response) => {
        res.writeHead(response.statusCode ?? 502, {
          ...response.headers,
          'x-viajacol-router': 'local',
        });
        response.pipe(res);
      },
    );
    upstream.on('error', () => {
      if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' });
      res.end(`La zona ${zone} no responde en el puerto ${port}`);
    });
    req.pipe(upstream);
  });

  server.on('upgrade', (req, socket, head) => {
    const { port } = targetFor(map, req.url, ports);
    const upstream = net.connect(port, host, () => {
      const lines = [`${req.method} ${req.url} HTTP/${req.httpVersion}`];
      for (let i = 0; i < req.rawHeaders.length; i += 2)
        lines.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}`);
      upstream.write(`${lines.join('\r\n')}\r\n\r\n`);
      if (head?.length) upstream.write(head);
      socket.pipe(upstream).pipe(socket);
    });
    upstream.on('error', () => socket.destroy());
    socket.on('error', () => upstream.destroy());
  });

  return server;
}

const isMain = process.argv[1]?.replaceAll('\\', '/').endsWith('scripts/dev/zone-router.mjs');
if (isMain) {
  const index = process.argv.indexOf('--port');
  const port = index > 0 ? Number(process.argv[index + 1]) : 3030;
  createZoneRouter().listen(port, () => {
    console.log(`Enrutador de zonas en http://localhost:${port}/ViajaCol`);
  });
}
