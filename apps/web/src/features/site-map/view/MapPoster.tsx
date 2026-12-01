import mapData from '@viajacol/content/data/geo/departamentos.json';
import type { RegionSlug } from '@viajacol/content/constants';
import { ringPath } from '../model/projection';
import { REGION_COLORS } from '../model/siteMap';

/**
 * Póster del mapa (research D-06): los 33 departamentos en SVG, dibujados en el servidor con el color
 * de su región. La región elegida se resalta con CSS (`data-map-region` en el contenedor), sin volver a
 * dibujar los trazos en el cliente.
 */
export function MapPoster() {
  return (
    <svg
      viewBox={`0 0 ${mapData.width} ${mapData.height}`}
      aria-hidden="true"
      focusable="false"
      className="absolute inset-0 size-full"
    >
      {mapData.departments.map((department) => (
        <path
          key={department.name}
          d={department.polygons.flat().map(ringPath).join('')}
          fill={REGION_COLORS[department.region as RegionSlug]}
          fillRule="evenodd"
          data-region={department.region}
          className="site-map-department"
        />
      ))}
    </svg>
  );
}
