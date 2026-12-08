'use client';

import type { AssistantCard as Card } from '@viajacol/contracts/asistente';
import { useTranslations } from 'next-intl';
import { AddToTripButton } from '../../add-to-trip/view/AddToTripButton';

const KIND_KEYS = {
  sitio: 'kinds.sitio',
  fiesta: 'kinds.fiesta',
  plato: 'kinds.plato',
  experiencia: 'kinds.experiencia',
  guia: 'kinds.guia',
} as const;

/**
 * Tarjeta de una sugerencia (spec 012, FR-007 y FR-011): enlace a su página y, si Mi viaje la acepta, el mismo
 * «Agregar a Mi viaje» del catálogo, que usa el adaptador de la zona donde está la persona.
 */
export function AssistantCard({ card }: { card: Card }) {
  const t = useTranslations('assistant');
  return (
    <li className="rounded-lg border border-line bg-background p-3">
      <p className="text-xs font-semibold tracking-wide text-muted uppercase">
        {t(KIND_KEYS[card.kind])} · {card.region}
      </p>
      {/* Enlace normal: la página puede ser de otra zona, que se carga entera (spec 014). */}
      <a
        href={card.href}
        className="mt-1 inline-flex min-h-6 items-center font-semibold text-link underline-offset-2 hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-(--vc-focus)"
      >
        {card.name}
      </a>
      {card.addable && card.kind !== 'guia' ? (
        <AddToTripButton
          kind={card.kind}
          slug={card.slug}
          name={card.name}
          window={card.window}
          compact
        />
      ) : null}
    </li>
  );
}
