'use client';

import { TripActionsProvider } from '@viajacol/catalog/features/add-to-trip/TripActionsContext';
import type { ReactNode } from 'react';
import { createHttpTripActions } from './httpTripActions';

/** Adaptador de la zona guías: el diálogo usa la interfaz HTTP de web (spec 014 D-08; spec 015 D-07). */
const HTTP_ACTIONS = createHttpTripActions();

export function HttpTripActionsProvider({ children }: { children: ReactNode }) {
  return <TripActionsProvider actions={HTTP_ACTIONS}>{children}</TripActionsProvider>;
}
