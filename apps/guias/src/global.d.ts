import type { Messages } from '@viajacol/i18n';
import type { routing } from '@viajacol/shell/i18n/routing';
import type guides from '../messages/es.json';

declare module 'next-intl' {
  interface AppConfig {
    Locale: (typeof routing.locales)[number];
    /** Los mensajes compartidos más los propios de la zona (namespace `guides`, spec 015 D-05). */
    Messages: Messages & typeof guides;
  }
}
