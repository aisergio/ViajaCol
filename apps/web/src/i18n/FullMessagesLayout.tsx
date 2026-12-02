import { NextIntlClientProvider } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import { resolveLocale } from './locale';

type Props = { children: ReactNode; params: Promise<{ locale: string }> };

/**
 * Layout de segmento para las páginas que usan mensajes que el layout del idioma no manda al cliente
 * (`PAGE_ONLY_MESSAGES` en `clientMessages.ts`): su proveedor hereda el catálogo completo del idioma.
 * Fija el idioma antes, como todo layout con next-intl, para que las páginas estáticas sigan siéndolo.
 */
export default async function FullMessagesLayout({ children, params }: Props) {
  setRequestLocale(resolveLocale((await params).locale));
  return <NextIntlClientProvider>{children}</NextIntlClientProvider>;
}
