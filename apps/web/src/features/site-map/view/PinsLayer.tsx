'use client';

import { REGION_COLORS, type MapPin } from '../model/siteMap';

type Props = {
  pins: readonly MapPin[];
  width: number;
  height: number;
  /** Sin él (respaldo del servidor) los marcadores no responden al clic. */
  onSelect?: (slug: string) => void;
};

/**
 * Marcadores del póster (View). Son para el puntero: la lista de al lado hace lo mismo con el teclado
 * (WCAG 2.5.8, control equivalente), así que la capa queda fuera del árbol de accesibilidad.
 */
export function PinsLayer({ pins, width, height, onSelect }: Props) {
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      focusable="false"
      className="absolute inset-0 size-full"
    >
      {pins.map((pin) => {
        const active = onSelect !== undefined && !pin.dimmed;
        return (
          <g
            key={pin.slug}
            data-slug={pin.slug}
            data-selected={pin.selected ? 'true' : undefined}
            data-dimmed={pin.dimmed ? 'true' : undefined}
            transform={`translate(${pin.x} ${pin.y})`}
            opacity={pin.dimmed ? 0.25 : 1}
            className={active ? 'cursor-pointer' : undefined}
            onClick={active ? () => onSelect(pin.slug) : undefined}
          >
            <title>{pin.name}</title>
            <circle r={22} fill="transparent" />
            {pin.selected ? (
              <circle r={21} fill="none" stroke="var(--vc-foreground)" strokeWidth={4} />
            ) : null}
            <circle
              r={pin.selected ? 14 : 10}
              fill={REGION_COLORS[pin.region]}
              stroke="#ffffff"
              strokeWidth={3}
            />
          </g>
        );
      })}
    </svg>
  );
}
