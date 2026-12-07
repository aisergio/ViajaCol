import { describe, expect, it, vi } from 'vitest';
import { createHttpTripActions } from './httpTripActions';

const trip = {
  tripId: 'abc-1',
  name: 'Caribe en enero',
  startDate: '2027-01-10',
  endDate: '2027-01-17',
  count: 2,
};
const reply = (status: number, body?: unknown) =>
  vi.fn(async () =>
    body === undefined ? new Response(null, { status }) : Response.json(body, { status }),
  );

describe('adaptador HTTP de «Mi viaje» (contrato mi-viaje v1)', () => {
  it('lista los viajes del usuario', async () => {
    const fetchMock = reply(200, { trips: [trip] });
    const actions = createHttpTripActions('/ViajaCol', fetchMock);
    await expect(actions.list()).resolves.toEqual({ ok: true, trips: [trip] });
    expect(fetchMock).toHaveBeenCalledWith('/ViajaCol/api/mi-viaje/viajes', expect.anything());
  });

  it.each([
    [401, { error: 'sin-sesion' }, 'sin-sesion'],
    [503, { error: 'no-disponible' }, 'no-disponible'],
    [200, { trips: 'no' }, 'no-disponible'],
    [500, undefined, 'no-disponible'],
  ])('al listar, %i se traduce a %s', async (status, body, error) => {
    const actions = createHttpTripActions('/ViajaCol', reply(status, body));
    await expect(actions.list()).resolves.toEqual({ ok: false, error });
  });

  it('agrega con POST y el cuerpo del contrato', async () => {
    const fetchMock = reply(201, { ok: true });
    const actions = createHttpTripActions('/ViajaCol', fetchMock);
    await expect(actions.add('en', 'abc-1', 'fiesta', 'carnaval', 2)).resolves.toEqual({
      ok: true,
    });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/ViajaCol/api/mi-viaje/viajes/abc-1/elementos');
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({
      locale: 'en',
      kind: 'fiesta',
      slug: 'carnaval',
      day: 2,
    });
  });

  it('sin día no manda el campo y con un idioma raro usa español', async () => {
    const fetchMock = reply(201, { ok: true });
    await createHttpTripActions('/ViajaCol', fetchMock).add('fr', 'abc-1', 'sitio', 'monserrate');
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({
      locale: 'es',
      kind: 'sitio',
      slug: 'monserrate',
    });
  });

  it.each([
    [404, { error: 'no-encontrado' }, 'no-encontrado'],
    [409, { error: 'duplicado' }, 'duplicado'],
    [409, { error: 'limite' }, 'limite'],
    [401, { error: 'sin-sesion' }, 'sin-sesion'],
    [403, { error: 'origen' }, 'no-disponible'],
    [400, { error: 'invalido' }, 'invalido'],
  ])('al agregar, %i %j se traduce a %s', async (status, body, error) => {
    const actions = createHttpTripActions('/ViajaCol', reply(status, body));
    await expect(actions.add('es', 'abc-1', 'fiesta', 'carnaval')).resolves.toEqual({
      ok: false,
      error,
    });
  });

  it('una falla de red es no-disponible', async () => {
    const broken = vi.fn(async () => {
      throw new TypeError('sin red');
    });
    const actions = createHttpTripActions('/ViajaCol', broken);
    await expect(actions.list()).resolves.toEqual({ ok: false, error: 'no-disponible' });
    await expect(actions.add('es', 'abc-1', 'fiesta', 'carnaval')).resolves.toEqual({
      ok: false,
      error: 'no-disponible',
    });
  });
});
