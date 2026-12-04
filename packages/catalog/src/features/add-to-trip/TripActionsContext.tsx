'use client';

import { createContext, type ReactNode, use } from 'react';
import type { AddToTripDialogActions } from './viewmodel/useAddToTripDialogViewModel';

/**
 * Puerto de «Agregar a Mi viaje» (spec 014, research D-08). Las Server Actions pertenecen al build que las
 * define, así que cada zona inyecta su adaptador: web usa sus Server Actions y las demás zonas usan la
 * interfaz HTTP de web (contrato `mi-viaje` v1). El ViewModel del diálogo no cambia de una a otra.
 *
 * El valor debe ser estable (una constante del módulo del adaptador): el ViewModel lo usa como
 * dependencia de su efecto.
 */
const TripActionsContext = createContext<AddToTripDialogActions | null>(null);

export function TripActionsProvider({
  actions,
  children,
}: {
  actions: AddToTripDialogActions;
  children: ReactNode;
}) {
  return <TripActionsContext value={actions}>{children}</TripActionsContext>;
}

export function useTripActions(): AddToTripDialogActions {
  const actions = use(TripActionsContext);
  if (!actions)
    throw new Error('Falta TripActionsProvider: cada zona provee las acciones de Mi viaje');
  return actions;
}
