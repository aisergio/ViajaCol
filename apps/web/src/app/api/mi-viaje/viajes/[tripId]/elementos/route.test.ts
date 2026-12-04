// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { newTrip } from '@/domain/trip';
import { createMemoryTripsRepository } from '@/server/application/trips/memory-repository';

const getSessionUser = vi.fn();
const getAccountServices = vi.fn();
vi.mock('@/server/auth/session', () => ({ getSessionUser }));
vi.mock('@/server/account-services', () => ({ getAccountServices }));
vi.mock('@/server/auth/auth', () => ({
  getAuthConfig: async () => ({ origin: 'https://aisergio.dev' }),
}));

const { POST } = await import('./route');

const now = new Date('2026-12-04T15:00:00.000Z');
const ana = { sub: 'sub-ana', email: 'a@example.org', name: 'Ana' };
const tripOf = (sub: string) =>
  newTrip({
    sub,
    tripId: 'v-1',
    details: {
      name: 'Caribe',
      startDate: '2027-02-05',
      endDate: '2027-02-09',
      travelers: 2,
      budget: 0,
    },
    now,
  });
const post = (
  body: unknown,
  { tripId = 'v-1', headers = { 'sec-fetch-site': 'same-origin' } as Record<string, string> } = {},
) =>
  POST(
    new Request(`https://aisergio.dev/ViajaCol/api/mi-viaje/viajes/${tripId}/elementos`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
    { params: Promise.resolve({ tripId }) },
  );
const fiesta = { locale: 'es', kind: 'fiesta', slug: 'carnaval-de-barranquilla', day: 1 };

function withRepo(sub = 'sub-ana') {
  const repo = createMemoryTripsRepository([tripOf(sub)]);
  getAccountServices.mockResolvedValue({ trips: repo });
  return repo;
}

afterEach(() => {
  vi.restoreAllMocks();
  getSessionUser.mockReset();
  getAccountServices.mockReset();
});

describe('POST /api/mi-viaje/viajes/{tripId}/elementos (contrato mi-viaje v1)', () => {
  it('agrega la ficha al viaje del usuario, en el día pedido, con el nombre del catálogo', async () => {
    getSessionUser.mockResolvedValue(ana);
    const repo = withRepo();
    const response = await post(fiesta);
    expect(response.status).toBe(201);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(await response.json()).toEqual({ ok: true });
    const saved = await repo.get('sub-ana', 'v-1');
    const item = saved?.items.find((entry) => entry.kind === 'fiesta');
    expect(item).toMatchObject({ slug: 'carnaval-de-barranquilla', day: 1 });
    expect(item && 'title' in item ? item.title : '').toContain('Carnaval');
  });

  it('una segunda vez responde 409 duplicado', async () => {
    getSessionUser.mockResolvedValue(ana);
    withRepo();
    await post(fiesta);
    const response = await post(fiesta);
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'duplicado' });
  });

  it('el viaje de otro usuario es 404 aunque exista', async () => {
    getSessionUser.mockResolvedValue(ana);
    withRepo('sub-otro');
    const response = await post(fiesta);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'no-encontrado' });
  });

  it.each([
    ['un cuerpo que no es JSON', '{no-json'],
    ['un tipo desconocido', { ...fiesta, kind: 'hotel' }],
    ['una ficha que no existe', { ...fiesta, slug: 'no-existe' }],
    ['un campo extra (el nombre nunca viene del navegador)', { ...fiesta, name: 'X' }],
    ['más de 1 KB', { ...fiesta, slug: 'a'.repeat(1100) }],
  ])('rechaza %s con 400', async (_case, body) => {
    getSessionUser.mockResolvedValue(ana);
    withRepo();
    const response = await post(body);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'invalido' });
  });

  it('rechaza un viaje con formato inválido con 400', async () => {
    getSessionUser.mockResolvedValue(ana);
    const response = await post(fiesta, { tripId: 'a%2Fb' });
    expect(response.status).toBe(400);
  });

  it('sin sesión responde 401 y borra la cookie indicadora', async () => {
    getSessionUser.mockResolvedValue(null);
    const response = await post(fiesta);
    expect(response.status).toBe(401);
    expect(response.headers.get('set-cookie')).toContain('viajacol.con_sesion=;');
  });

  it.each([
    ['otro sitio', { 'sec-fetch-site': 'cross-site' }],
    ['un origen ajeno sin Sec-Fetch-Site', { origin: 'https://otro.example' }],
    ['ninguna marca de origen', {}],
  ])('rechaza %s con 403 sin tocar la sesión', async (_case, headers) => {
    const response = await post(fiesta, { headers });
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'origen' });
    expect(getSessionUser).not.toHaveBeenCalled();
  });

  it('acepta el origen del sitio cuando el navegador no envía Sec-Fetch-Site', async () => {
    getSessionUser.mockResolvedValue(ana);
    withRepo();
    const response = await post(fiesta, { headers: { origin: 'https://aisergio.dev' } });
    expect(response.status).toBe(201);
  });

  it('una falla de infraestructura es 503', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    getSessionUser.mockResolvedValue(ana);
    getAccountServices.mockRejectedValue(new Error('sin tabla'));
    const response = await post(fiesta);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: 'no-disponible' });
  });
});
