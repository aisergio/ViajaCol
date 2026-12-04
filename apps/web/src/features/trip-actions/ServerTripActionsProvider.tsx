'use client';

import { TripActionsProvider } from '@viajacol/catalog/features/add-to-trip/TripActionsContext';
import type { ReactNode } from 'react';
import { agregarAlViaje, listarMisViajes } from '@/app/[locale]/mi-viaje/actions';

/** Adaptador de la zona web: el diálogo usa las Server Actions de «Mi viaje» (spec 014, D-08). */
const SERVER_ACTIONS = { list: listarMisViajes, add: agregarAlViaje };

export function ServerTripActionsProvider({ children }: { children: ReactNode }) {
  return <TripActionsProvider actions={SERVER_ACTIONS}>{children}</TripActionsProvider>;
}
