'use client';

import { TripActionsProvider } from '@viajacol/catalog/features/add-to-trip/TripActionsContext';
import type { ReactNode } from 'react';
import { createHttpTripActions } from './httpTripActions';

/** Adaptador de la zona eventos: el diálogo usa la interfaz HTTP de web (spec 014, D-08). */
const HTTP_ACTIONS = createHttpTripActions();

export function HttpTripActionsProvider({ children }: { children: ReactNode }) {
  return <TripActionsProvider actions={HTTP_ACTIONS}>{children}</TripActionsProvider>;
}
