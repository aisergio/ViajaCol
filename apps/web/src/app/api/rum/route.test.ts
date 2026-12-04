// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const loadPageTemplates = vi.fn();
vi.mock('@viajacol/shell/server/route-modes/routeModes', () => ({ loadPageTemplates }));

const { POST } = await import('./route');
const { resetRumQuota } = await import('@viajacol/shell/server/rum/throttle');

const valid = {
  v: 1,
  navs: [{ path: '/en/sitios/monserrate', type: 'navigate', metrics: { LCP: 1500, TTFB: 120 } }],
};

function post(body: string, headers: Record<string, string> = {}) {
  return POST(
    new Request('http://localhost/ViajaCol/api/rum', {
      method: 'POST',
      headers: { 'content-type': 'text/plain;charset=UTF-8', ...headers },
      body,
    }),
  );
}

describe('POST /api/rum', () => {
  let log: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    resetRumQuota();
    loadPageTemplates.mockReset();
    loadPageTemplates.mockResolvedValue(['/[locale]', '/[locale]/sitios/[slug]']);
    log = vi.spyOn(console, 'log').mockImplementation(() => {});
  });
  afterEach(() => log.mockRestore());

  it('acepta un envío válido con 204 y escribe una línea EMF por navegación', async () => {
    const response = await post(JSON.stringify(valid), { 'sec-fetch-site': 'same-origin' });
    expect(response.status).toBe(204);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(log).toHaveBeenCalledTimes(1);
    const line = JSON.parse(String(log.mock.calls[0]?.[0]));
    expect(line).toMatchObject({
      Zone: 'web',
      LCP: 1500,
      TTFB: 120,
      route: '/[locale]/sitios/[slug]',
      locale: 'en',
      event: 'rum',
    });
    expect(line._aws.CloudWatchMetrics[0].Namespace).toBe('ViajaCol/RUM');
  });

  it('rechaza con 403 lo que llega de otro sitio', async () => {
    const response = await post(JSON.stringify(valid), { 'sec-fetch-site': 'cross-site' });
    expect(response.status).toBe(403);
    expect(log).not.toHaveBeenCalled();
  });

  it('rechaza con 413 un cuerpo de más de 4 KB', async () => {
    const response = await post('x'.repeat(4097));
    expect(response.status).toBe(413);
    expect(log).not.toHaveBeenCalled();
  });

  it.each([
    ['JSON roto', '{'],
    ['fuera del esquema', JSON.stringify({ v: 1, navs: [] })],
  ])('rechaza con 400 un cuerpo con %s', async (_name, body) => {
    const response = await post(body);
    expect(response.status).toBe(400);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(log).not.toHaveBeenCalled();
  });

  it('limita cada instancia a 30 navegaciones por minuto (429)', async () => {
    const tenNavs = JSON.stringify({ v: 1, navs: Array.from({ length: 10 }, () => valid.navs[0]) });
    for (let i = 0; i < 3; i += 1) expect((await post(tenNavs)).status).toBe(204);
    expect((await post(JSON.stringify(valid))).status).toBe(429);
    expect(log).toHaveBeenCalledTimes(30);
  });

  it('sin plantillas del build registra la ruta como «other»', async () => {
    loadPageTemplates.mockRejectedValue(new Error('ENOENT'));
    const response = await post(JSON.stringify(valid));
    expect(response.status).toBe(204);
    expect(JSON.parse(String(log.mock.calls[0]?.[0])).route).toBe('other');
  });
});
