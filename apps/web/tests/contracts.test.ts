// @vitest-environment node
import { type EditionsResponse, editionsResponseSchema } from '@viajacol/contracts/fiestas';
import { meResponseSchema } from '@viajacol/contracts/cuenta';
import { tripSummarySchema } from '@viajacol/contracts/mi-viaje';
import { describe, expect, it } from 'vitest';
import { newTrip } from '@/domain/trip';
import { festivalsInDates } from '@/features/personal-home/model/festivalsInDates';
import { toTripSummary } from '@/server/trips/summary';

// Pruebas de contrato de la zona web (spec 014, FR-017): lo que produce y lo que consume.
describe('contratos de la zona web', () => {
  it('produce mi-viaje v1: el resumen de un viaje cumple el esquema que lee el diálogo de otras zonas', () => {
    const trip = newTrip({
      sub: 'sub-ana',
      tripId: 'v-1',
      details: {
        name: 'Caribe',
        startDate: '2027-02-05',
        endDate: '2027-02-09',
        travelers: 2,
        budget: 0,
      },
      now: new Date('2026-12-04T15:00:00Z'),
    });
    expect(tripSummarySchema.safeParse(toTripSummary(trip)).success).toBe(true);
  });

  it('produce cuenta v1: el nombre de la cabecera cumple el esquema', () => {
    expect(meResponseSchema.safeParse({ name: 'Ana' }).success).toBe(true);
  });

  it('consume fiestas v1: la portada personalizada funciona con una respuesta que cumple el contrato', () => {
    const response: EditionsResponse = editionsResponseSchema.parse({
      coverageEnd: '2027-12-31',
      editions: [
        {
          festival: 'carnaval-de-barranquilla',
          start: '2027-02-06',
          end: '2027-02-09',
          status: 'confirmed',
          source: 'https://www.carnavaldebarranquilla.org',
          note: null,
        },
      ],
    });
    const result = festivalsInDates({ startDate: '2027-02-05', endDate: '2027-02-10' }, response, {
      'carnaval-de-barranquilla': { name: 'Carnaval de Barranquilla', place: 'Barranquilla' },
    });
    expect(result.status).toBe('list');
    expect(result.status === 'list' ? result.festivals[0]?.day : null).toBe(1);
  });
});
