/**
 * Navegación del sitio. `Link` es consciente de la zona (spec 014, FR-008): dentro de la zona navega sin
 * recargar y hacia otra zona carga el documento. Así ningún enlace de las zonas ni de los paquetes
 * compartidos intenta la navegación interna contra un build ajeno.
 */
export { getPathname, redirect, usePathname, useRouter } from './intl-navigation';
export { ZoneLink as Link } from '../components/ZoneLink';
