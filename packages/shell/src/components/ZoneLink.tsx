'use client';

import { useLocale } from 'next-intl';
import type { ComponentProps } from 'react';
import { IntlLink as Link } from '../i18n/intl-navigation';
import { crossZoneHref, isCrossZoneRoute } from './zone';

type LinkProps = ComponentProps<typeof Link>;
type Href = LinkProps['href'];

/** Convierte el `href` de next-intl (texto u objeto) en una ruta con su consulta. */
export function routeOf(href: Href): string {
  if (typeof href === 'string') return href;
  const pathname = String(href.pathname ?? '/');
  const query = href.query
    ? new URLSearchParams(
        Object.entries(href.query).flatMap(([key, value]) =>
          (Array.isArray(value) ? value : [value])
            .filter((item) => item !== undefined && item !== null)
            .map((item) => [key, String(item)] as [string, string]),
        ),
      ).toString()
    : '';
  return query ? `${pathname}?${query}` : pathname;
}

/**
 * Enlace consciente de la zona (spec 014, FR-008). Dentro de la misma zona es el `Link` de next-intl, con
 * navegación interna y precarga. Hacia otra zona es un `<a>` normal: el `Link` intentaría precargar y
 * navegar sin recargar contra un build que no es el suyo. La recarga del documento la esconden las
 * Speculation Rules, que preparan la página de destino por adelantado.
 */
export function ZoneLink({ href, locale: targetLocale, ...props }: LinkProps) {
  const locale = useLocale();
  const route = routeOf(href);
  if (!isCrossZoneRoute(route)) return <Link href={href} locale={targetLocale} {...props} />;

  // Lo que solo entiende el Link de Next.js no va al <a>.
  const anchor: Record<string, unknown> = { ...props };
  // `transitionTypes` (View Transitions del Link) tampoco: entre zonas el documento se recarga.
  for (const key of [
    'prefetch',
    'replace',
    'scroll',
    'shallow',
    'passHref',
    'legacyBehavior',
    'as',
    'transitionTypes',
  ])
    delete anchor[key];
  const language = typeof targetLocale === 'string' ? targetLocale : locale;
  return <a {...(anchor as ComponentProps<'a'>)} href={crossZoneHref(route, language)} />;
}
