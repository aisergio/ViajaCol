// @vitest-environment node
import { editionsResponseSchema } from '@viajacol/contracts/fiestas';
import { addItemRequestSchema } from '@viajacol/contracts/mi-viaje';
import { describe, expect, it, vi } from 'vitest';
import { createHttpTripActions } from '@/features/trips-http/httpTripActions';
import { listEditions } from '@/server/application/festivals/use-cases';
import { seedFestivalEditionsRepository } from '@/server/infrastructure/seed/festival-editions-seed-repository';

// Pruebas de contrato de la zona eventos (spec 014, FR-017): lo que produce y lo que consume.
describe('contratos de la zona eventos', () => {
  it('produce fiestas v1: la respuesta de /api/fiestas con las ediciones de la semilla cumple el esquema', async () => {
    const body = await listEditions(seedFestivalEditionsRepository);
    expect(editionsResponseSchema.safeParse(body).success).toBe(true);
    expect(body.editions.length).toBeGreaterThanOrEqual(24);
  });

  it('consume mi-viaje v1: el cuerpo que envía el adaptador cumple el esquema de web', async () => {
    const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
      async () => new Response(JSON.stringify({ ok: true }), { status: 201 }),
    );
    await createHttpTripActions('/ViajaCol', fetchMock as unknown as typeof fetch).add(
      'es',
      'v-1',
      'fiesta',
      'carnaval-de-barranquilla',
      3,
    );
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(addItemRequestSchema.safeParse(body).success).toBe(true);
  });
});
