import type { Messages } from '@viajacol/i18n';
import type { routing } from '@viajacol/shell/i18n/routing';

declare module 'next-intl' {
  interface AppConfig {
    Locale: (typeof routing.locales)[number];
    Messages: Messages;
  }
}
