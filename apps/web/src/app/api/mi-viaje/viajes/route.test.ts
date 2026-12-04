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

const { GET } = await import('./route');

const now = new Date('2026-12-04T15:00:00.000Z');
const trip = (sub: string, tripId: string, name: string, startDate: string) =>
  newTrip({
    sub,
    tripId,
    details: { name, startDate, endDate: startDate, travelers: 2, budget: 0 },
    now,
  });
const request = (headers: Record<string, string> = { 'sec-fetch-site': 'same-origin' }) =>
  new Request('https://aisergio.dev/ViajaCol/api/mi-viaje/viajes', { headers });

afterEach(() => {
  vi.restoreAllMocks();
  getSessionUser.mockReset();
  getAccountServices.mockReset();
});

describe('GET /api/mi-viaje/viajes (contrato mi-viaje v1)', () => {
  it('lista solo los viajes del usuario de la sesión, privado y sin caché', async () => {
    getSessionUser.mockResolvedValue({ sub: 'sub-ana', email: 'a@example.org', name: 'Ana' });
    const repo = createMemoryTripsRepository([
      trip('sub-ana', 'v-2', 'Pacífico', '2027-03-01'),
      trip('sub-ana', 'v-1', 'Caribe', '2027-01-10'),
      trip('sub-otro', 'v-3', 'Ajeno', '2027-02-01'),
    ]);
    getAccountServices.mockResolvedValue({ trips: repo });
    const response = await GET(request());
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    const body = (await response.json()) as { trips: { tripId: string; count: number }[] };
    expect(body.trips.map((item) => item.tripId)).toEqual(['v-1', 'v-2']);
    expect(body.trips[0]).toEqual({
      tripId: 'v-1',
      name: 'Caribe',
      startDate: '2027-01-10',
      endDate: '2027-01-10',
      count: 0,
    });
  });

  it('sin sesión responde 401 y borra la cookie indicadora', async () => {
    getSessionUser.mockResolvedValue(null);
    const response = await GET(request());
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'sin-sesion' });
    expect(response.headers.get('set-cookie')).toContain('viajacol.con_sesion=;');
  });

  it('rechaza una petición marcada como de otro sitio', async () => {
    const response = await GET(request({ 'sec-fetch-site': 'cross-site' }));
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'origen' });
    expect(getSessionUser).not.toHaveBeenCalled();
  });

  it('una falla de infraestructura es 503', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    getSessionUser.mockResolvedValue({ sub: 'sub-ana', email: 'a@example.org', name: 'Ana' });
    getAccountServices.mockRejectedValue(new Error('sin tabla'));
    const response = await GET(request());
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: 'no-disponible' });
  });
});
