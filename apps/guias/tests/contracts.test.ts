// @vitest-environment node
import { addItemRequestSchema, tripListResponseSchema } from '@viajacol/contracts/mi-viaje';
import { isZoneName } from '@viajacol/contracts/zones';
import { describe, expect, it, vi } from 'vitest';
import { createHttpTripActions } from '@/features/trips-http/httpTripActions';
import { HIGHLIGHT_CATEGORIES, draftKindOf } from '@/features/guides/model/guides';
import pkg from '../package.json';

// Pruebas de contrato de la zona guías (spec 015, research D-07): lo que consume y lo que no.
describe('contratos de la zona guías', () => {
  it('es una zona del mapa v1', () => {
    expect(isZoneName('guias')).toBe(true);
  });

  it.each(HIGHLIGHT_CATEGORIES)(
    'consume mi-viaje v1: agregar una ficha de %s envía un cuerpo que cumple el esquema de web',
    async (category) => {
      const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
        async () => new Response(JSON.stringify({ ok: true }), { status: 201 }),
      );
      await createHttpTripActions('/ViajaCol', fetchMock as unknown as typeof fetch).add(
        'en',
        'v-1',
        draftKindOf(category),
        'una-ficha',
      );
      const [url, init] = fetchMock.mock.calls[0] ?? [];
      expect(url).toBe('/ViajaCol/api/mi-viaje/viajes/v-1/elementos');
      expect(addItemRequestSchema.safeParse(JSON.parse(String(init?.body))).success).toBe(true);
    },
  );

  it('consume mi-viaje v1: entiende la lista de viajes que responde web', async () => {
    const body = {
      trips: [
        {
          tripId: 'v-1',
          name: 'Pacífico',
          startDate: '2027-08-01',
          endDate: '2027-08-08',
          count: 0,
        },
      ],
    };
    expect(tripListResponseSchema.safeParse(body).success).toBe(true);
    const fetchMock = vi.fn(async () => Response.json(body));
    const result = await createHttpTripActions('/ViajaCol', fetchMock).list();
    expect(result).toEqual({ ok: true, trips: body.trips });
  });

  it('no lee datos de otras zonas: sin SDK de AWS (FR-006 y FR-009)', () => {
    const dependencies = Object.keys(pkg.dependencies);
    expect(dependencies.filter((name) => name.startsWith('@aws-sdk/'))).toEqual([]);
  });
});
