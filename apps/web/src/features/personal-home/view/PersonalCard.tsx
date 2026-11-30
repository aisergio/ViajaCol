import type { ReactNode } from 'react';

/** Botón principal y enlace de texto de la franja «Para ti». */
export const PRIMARY_LINK =
  'inline-flex min-h-11 items-center rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90';
export const TEXT_LINK =
  'inline-flex min-h-11 items-center text-sm font-semibold text-link underline underline-offset-4';

export const TRIP_CARD_ID = 'proximo-viaje';
export const FESTIVALS_CARD_ID = 'fiestas-en-tus-fechas';

type Props = { id: string; title: string; busy?: boolean; children: ReactNode };

/**
 * Tarjeta de la franja «Para ti» (spec 010). Sirve en el servidor (invitaciones del HTML) y en el
 * cliente (esqueleto y contenido personal). El alto mínimo es el mismo en todos los estados, así el
 * cambio después de hidratar ocurre dentro de una caja reservada (research D-06).
 */
export function PersonalCard({ id, title, busy = false, children }: Props) {
  return (
    <article
      aria-labelledby={id}
      aria-busy={busy || undefined}
      className="flex min-h-56 flex-col gap-3 rounded-xl border border-line bg-surface p-6 shadow-sm"
    >
      <h3 id={id} className="font-display text-2xl font-bold">
        {title}
      </h3>
      {children}
    </article>
  );
}

/** Barras grises mientras carga; el lector de pantalla oye «Cargando…». */
export function SkeletonLines({ label }: { label: string }) {
  return (
    <>
      <div aria-hidden="true" className="space-y-3 pt-1">
        <div className="h-6 w-2/3 rounded bg-line motion-safe:animate-pulse" />
        <div className="h-4 w-1/2 rounded bg-line motion-safe:animate-pulse" />
        <div className="h-4 w-3/4 rounded bg-line motion-safe:animate-pulse" />
        <div className="h-11 w-36 rounded-md bg-line motion-safe:animate-pulse" />
      </div>
      <p className="sr-only">{label}</p>
    </>
  );
}
