import type { TripSummary } from '@viajacol/contracts/mi-viaje';
import type { Trip } from '@/domain/trip';

/** Resumen de un viaje para el diálogo «Agregar a Mi viaje» (contrato `mi-viaje` v1, spec 014). */
export function toTripSummary(trip: Trip): TripSummary {
  return {
    tripId: trip.tripId,
    name: trip.name,
    startDate: trip.startDate,
    endDate: trip.endDate,
    count: trip.items.length,
  };
}
