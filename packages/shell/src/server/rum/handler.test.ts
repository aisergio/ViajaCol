// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../route-modes/routeModes', () => ({
  loadPageTemplates: async () => ['/[locale]/calendario', '/[locale]/fiestas/[slug]'],
}));

const { handleRumPost } = await import('./handler');

const nav = { path: '/fiestas/carnaval', type: 'navigate', metrics: { LCP: 1830 } };
const beacon = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('https://aisergio.dev/ViajaCol/api/eventos/rum', {
    method: 'POST',
    headers: { 'content-type': 'text/plain', 'sec-fetch-site': 'same-origin', ...headers },
    body: JSON.stringify(body),
  });

afterEach(() => vi.restoreAllMocks());

describe('RUM distribuido (contrato rum v1, spec 014)', () => {
  it('escribe la línea EMF con la Zone de la zona que recibe y su plantilla de ruta', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const response = await handleRumPost(beacon({ v: 1, zone: 'eventos', navs: [nav] }), 'eventos');
    expect(response.status).toBe(204);
    const line = JSON.parse(String(log.mock.calls[0]?.[0])) as Record<string, unknown>;
    expect(line.Zone).toBe('eventos');
    expect(line.route).toBe('/[locale]/fiestas/[slug]');
  });

  it('acepta envíos sin zona (pestañas abiertas antes de la publicación)', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const response = await handleRumPost(beacon({ v: 1, navs: [nav] }), 'eventos');
    expect(response.status).toBe(204);
  });

  it('rechaza con 400 una zona que no es la que recibe', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const response = await handleRumPost(beacon({ v: 1, zone: 'web', navs: [nav] }), 'eventos');
    expect(response.status).toBe(400);
    expect(log).not.toHaveBeenCalled();
  });

  it('rechaza otro sitio, cuerpos grandes y JSON inválido', async () => {
    expect(
      (
        await handleRumPost(
          beacon({ v: 1, navs: [nav] }, { 'sec-fetch-site': 'cross-site' }),
          'web',
        )
      ).status,
    ).toBe(403);
    const big = new Request('https://x/', { method: 'POST', body: 'a'.repeat(5000) });
    expect((await handleRumPost(big, 'web')).status).toBe(413);
    const broken = new Request('https://x/', { method: 'POST', body: '{no' });
    expect((await handleRumPost(broken, 'web')).status).toBe(400);
  });
});
