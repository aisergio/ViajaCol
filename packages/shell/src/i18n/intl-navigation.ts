import { createNavigation } from 'next-intl/navigation';
import { routing } from './routing';

/**
 * Navegación de next-intl sin conocer las zonas. Solo la usan `ZoneLink` e `IntentLink`; el resto del
 * código importa `./navigation`, cuyo `Link` sí distingue las zonas (spec 014).
 */
export const {
  Link: IntlLink,
  redirect,
  usePathname,
  useRouter,
  getPathname,
} = createNavigation(routing);
