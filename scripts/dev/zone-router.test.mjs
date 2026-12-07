import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { loadZoneMap, localPort } from '../lib/zones.mjs';
import { createZoneRouter, targetFor } from './zone-router.mjs';

const map = loadZoneMap();

describe('reparto del enrutador local (mismo mapa que CloudFront)', () => {
  for (const [url, zone] of [
    ['/ViajaCol', 'web'],
    ['/ViajaCol/sitios/monserrate', 'web'],
    ['/ViajaCol/fiestas', 'eventos'],
    ['/ViajaCol/en/calendario?mes=2027-02', 'eventos'],
    ['/ViajaCol/api/fiestas', 'eventos'],
    ['/ViajaCol/eventos-static/_next/static/chunks/a.js', 'eventos'],
    ['/ViajaCol/_next/static/chunks/a.js', 'web'],
    // Zona guías (spec 015): páginas, operación y recursos bajo su prefijo.
    ['/ViajaCol/guias', 'guias'],
    ['/ViajaCol/en/guias/pacifica', 'guias'],
    ['/ViajaCol/api/guias/health', 'guias'],
    ['/ViajaCol/guias-static/_next/static/chunks/a.js', 'guias'],
    ['/favicon.ico', 'web'],
  ]) {
    it(`${url} → ${zone}`, () => {
      assert.equal(targetFor(map, url).zone, zone);
    });
  }

  it('usa el puerto del mapa o el que se le pase', () => {
    assert.equal(targetFor(map, '/ViajaCol/fiestas').port, map.zones.eventos.devPort);
    assert.equal(targetFor(map, '/ViajaCol/fiestas', { eventos: 4999 }).port, 4999);
    assert.equal(targetFor(map, '/ViajaCol/guias/caribe').port, 3103);
  });

  it('solo acepta del mapa puertos locales entre 3100 y 3999', () => {
    assert.equal(localPort(3102), 3102);
    assert.equal(localPort('3101'), 3101);
    for (const port of [22, 80, 3099, 4000, 'abc', undefined]) {
      assert.throws(() => localPort(port), /fuera del rango/);
    }
    const edited = structuredClone(map);
    edited.zones.eventos.devPort = 22;
    assert.throws(() => targetFor(edited, '/ViajaCol/fiestas'), /fuera del rango/);
  });
});

describe('proxy HTTP', () => {
  const servers = [];
  let routerPort;

  // Dos «zonas» falsas que responden quién son, el método, el Host y el cuerpo recibido.
  const fakeZone = (name) =>
    new Promise((resolve) => {
      const server = http.createServer((req, res) => {
        let body = '';
        req.on('data', (chunk) => (body += chunk));
        req.on('end', () => {
          res.writeHead(200, { 'content-type': 'application/json', 'x-viajacol-zone': name });
          res.end(
            JSON.stringify({
              zone: name,
              method: req.method,
              host: req.headers.host,
              url: req.url,
              body,
            }),
          );
        });
      });
      servers.push(server);
      server.listen(0, () => resolve(server.address().port));
    });

  const call = (path, options = {}) =>
    new Promise((resolve, reject) => {
      const req = http.request({ host: '127.0.0.1', port: routerPort, path, ...options }, (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () =>
          resolve({ status: res.statusCode, headers: res.headers, body: JSON.parse(data) }),
        );
      });
      req.on('error', reject);
      if (options.body) req.write(options.body);
      req.end();
    });

  before(async () => {
    const ports = {
      web: await fakeZone('web'),
      eventos: await fakeZone('eventos'),
      guias: await fakeZone('guias'),
    };
    const router = createZoneRouter({ map, ports });
    servers.push(router);
    await new Promise((resolve) => router.listen(0, resolve));
    routerPort = router.address().port;
  });

  after(() => {
    for (const server of servers) server.close();
  });

  it('envía cada ruta a su zona y marca la respuesta', async () => {
    const eventos = await call('/ViajaCol/calendario');
    assert.equal(eventos.body.zone, 'eventos');
    assert.equal(eventos.headers['x-viajacol-router'], 'local');
    const guias = await call('/ViajaCol/en/guias/caribe');
    assert.equal(guias.body.zone, 'guias');
    const web = await call('/ViajaCol/mi-viaje');
    assert.equal(web.body.zone, 'web');
  });

  it('conserva el Host, el método, la ruta y el cuerpo', async () => {
    const response = await call('/ViajaCol/api/eventos/health', {
      method: 'POST',
      headers: { host: 'localhost:3000', 'content-type': 'text/plain' },
      body: 'viajacol',
    });
    assert.equal(response.body.zone, 'eventos');
    assert.equal(response.body.method, 'POST');
    assert.equal(response.body.host, 'localhost:3000');
    assert.equal(response.body.url, '/ViajaCol/api/eventos/health');
    assert.equal(response.body.body, 'viajacol');
  });
});
