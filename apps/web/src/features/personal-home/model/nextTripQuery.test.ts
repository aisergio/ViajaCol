import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchNextTrip } from './nextTripQuery';

const summary = {
  tripId: 'v1',
  name: 'Caribe',
  startDate: '2026-12-20',
  endDate: '2026-12-27',
  travelers: 2,
  itemCount: 3,
  kinds: { sitio: 2, fiesta: 1, plato: 0, experiencia: 0, nota: 0 },
};
const reply = (body: unknown, status = 200) =>
  vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));

describe('nextTripQuery (spec 010, contracts/api.md)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('pide la API con la cookie y sin caché, y valida la respuesta', async () => {
    const fetchMock = reply({ trip: summary, more: 1 });
    vi.stubGlobal('fetch', fetchMock);
    await expect(fetchNextTrip()).resolves.toEqual({ status: 'signed-in', trip: summary, more: 1 });
    expect(fetchMock).toHaveBeenCalledWith(
      '/ViajaCol/api/mi-viaje/proximo',
      expect.objectContaining({ credentials: 'same-origin', cache: 'no-store' }),
    );
  });

  it('sin viajes próximos trae trip null', async () => {
    vi.stubGlobal('fetch', reply({ trip: null, more: 0 }));
    await expect(fetchNextTrip()).resolves.toEqual({ status: 'signed-in', trip: null, more: 0 });
  });

  it('un 401 es una sesión vencida: anónimo, sin error', async () => {
    vi.stubGlobal('fetch', reply({ error: 'sin-sesion' }, 401));
    await expect(fetchNextTrip()).resolves.toEqual({ status: 'anonymous' });
  });

  it('un 503 o una respuesta con otra forma son errores', async () => {
    vi.stubGlobal('fetch', reply({ error: 'no-disponible' }, 503));
    await expect(fetchNextTrip()).rejects.toThrow('HTTP 503');
    vi.stubGlobal('fetch', reply({ trip: { name: 'x' }, more: 0 }));
    await expect(fetchNextTrip()).rejects.toThrow();
  });
});
