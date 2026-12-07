import { messages } from '@viajacol/i18n';
import { hasLocale } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';
import { routing } from '@viajacol/shell/i18n/routing';
import en from '../../messages/en.json';
import es from '../../messages/es.json';

/** Textos de interfaz propios de la zona (spec 015, research D-05): el equipo de guías es su dueño. */
const own = { es, en } as const;

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  return { locale, messages: { ...messages[locale], ...own[locale] } };
});
