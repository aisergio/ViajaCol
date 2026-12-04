'use client';

import { QueryProvider } from '@viajacol/shell/components/providers/QueryProvider';
import type { FestivalNames } from '../model/festivalsInDates';
import { usePersonalHomeViewModel } from '../viewmodel/usePersonalHomeViewModel';
import { FestivalsCard } from './FestivalsCard';
import { TripCard } from './TripCard';

type Props = { mode: 'session' | 'draft'; festivalNames: FestivalNames; signInHref: string };

function Sections({ mode, festivalNames, signInHref }: Props) {
  const { tripCard, festivals } = usePersonalHomeViewModel({ mode, festivalNames });
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <TripCard state={tripCard} signInHref={signInHref} />
      <FestivalsCard state={festivals} />
    </div>
  );
}

/**
 * Bloque personal de la portada (spec 010), cargado diferido por la puerta. Monta su propio
 * `QueryClient` de pestaña: comparte la caché de las ediciones con el calendario y las fichas.
 */
export default function PersonalSections(props: Props) {
  return (
    <QueryProvider>
      <Sections {...props} />
    </QueryProvider>
  );
}
