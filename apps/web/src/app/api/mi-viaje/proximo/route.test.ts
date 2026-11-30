// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

const now = new Date('2026-11-27T15:00:00.000Z');
const trip = (sub: string, tripId: string, name: string, startDate: string, endDate: string) =>
  newTrip({
    sub,
    tripId,
    details: { name, startDate, endDate, travelers: 2, budget: 0 },
    now,
  });
const request = () =>
  new Request('https://aisergio.dev/ViajaCol/api/mi-viaje/proximo', {
    headers: { cookie: 'viajacol.con_sesion=1' },
  });

describe('GET /api/mi-viaje/proximo (spec 010, contracts/api.md)', () => {
  beforeEach(() => {
    // 30 de noviembre de 2026, 10:00 en Colombia.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-30T15:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    getSessionUser.mockReset();
    getAccountServices.mockReset();
  });

  it('responde el resumen del próximo viaje del usuario de la sesión, privado y sin caché', async () => {
    getSessionUser.mockResolvedValue({ sub: 'sub-ana', email: 'a@example.org', name: 'Ana' });
    const repo = createMemoryTripsRepository([
      trip('sub-ana', 'v1', 'Caribe', '2027-01-10', '2027-01-12'),
      trip('sub-ana', 'v2', 'Andes', '2026-12-20', '2026-12-22'),
      trip('sub-ana', 'v0', 'Pasado', '2026-11-01', '2026-11-03'),
      trip('sub-beto', 'v9', 'De Beto', '2026-12-01', '2026-12-02'),
    ]);
    getAccountServices.mockResolvedValue({ trips: repo });

    const response = await GET(request());

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    await expect(response.json()).resolves.toEqual({
      trip: {
        tripId: 'v2',
        name: 'Andes',
        startDate: '2026-12-20',
        endDate: '2026-12-22',
        travelers: 2,
        itemCount: 0,
        kinds: { sitio: 0, fiesta: 0, plato: 0, experiencia: 0, nota: 0 },
      },
      more: 1,
    });
  });

  it('responde trip null si no hay viajes que terminen hoy o después', async () => {
    getSessionUser.mockResolvedValue({ sub: 'sub-ana', email: 'a@example.org', name: 'Ana' });
    getAccountServices.mockResolvedValue({
      trips: createMemoryTripsRepository([
        trip('sub-ana', 'v0', 'Pasado', '2026-11-01', '2026-11-29'),
      ]),
    });

    const response = await GET(request());

    await expect(response.json()).resolves.toEqual({ trip: null, more: 0 });
  });

  it('sin sesión responde 401 privado y borra la cookie indicadora', async () => {
    getSessionUser.mockResolvedValue(null);

    const response = await GET(request());

    expect(response.status).toBe(401);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.headers.get('set-cookie')).toMatch(/^viajacol\.con_sesion=;.*Max-Age=0/);
    expect(getAccountServices).not.toHaveBeenCalled();
  });

  it('si falla la tabla responde 503 privado', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    getSessionUser.mockResolvedValue({ sub: 'sub-ana', email: 'a@example.org', name: 'Ana' });
    getAccountServices.mockResolvedValue({
      trips: { list: () => Promise.reject(new Error('dynamo')) },
    });

    const response = await GET(request());

    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    await expect(response.json()).resolves.toEqual({ error: 'no-disponible' });
  });
});
