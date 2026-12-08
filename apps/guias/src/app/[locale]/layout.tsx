import type { Metadata, Viewport } from 'next';
import { Inter, Space_Grotesk } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import { AssistantLauncher } from '@viajacol/catalog/features/assistant/view/AssistantLauncher';
import { SiteFooter } from '@viajacol/shell/components/layout/SiteFooter';
import { SiteHeader } from '@viajacol/shell/components/layout/SiteHeader';
import { SkipLink } from '@viajacol/shell/components/layout/SkipLink';
import { SpeculationRules } from '@viajacol/shell/components/SpeculationRules';
import { TricolorStrip } from '@viajacol/shell/components/layout/TricolorStrip';
import { ThemeScript } from '@viajacol/shell/features/theme/view/ThemeScript';
import { WebVitalsReporter } from '@viajacol/shell/features/web-vitals/view/WebVitalsReporter';
import { layoutClientMessages, omitMessages } from '@viajacol/shell/i18n/clientMessages';
import { htmlLang, resolveLocale } from '@viajacol/shell/i18n/locale';
import { routing } from '@viajacol/shell/i18n/routing';
import { HttpTripActionsProvider } from '@/features/trips-http/HttpTripActionsProvider';
import '@/styles/globals.css';

// `optional` con precarga (spec 004, D-11): la misma estrategia de fuentes que las otras zonas.
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'optional' });
const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-space-grotesk',
  display: 'optional',
});

type Props = { children: ReactNode; params: Promise<{ locale: string }> };

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0e1a20' },
  ],
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = resolveLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: 'meta' });
  return {
    metadataBase: new URL('https://aisergio.dev'),
    title: { default: t('title'), template: `%s · ${t('siteName')}` },
    description: t('description'),
    applicationName: t('siteName'),
    openGraph: {
      type: 'website',
      siteName: t('siteName'),
      title: t('title'),
      description: t('description'),
      locale: locale === 'es' ? 'es_CO' : 'en_US',
    },
  };
}

/** Documento de la zona guías (spec 015): el mismo shell que web y eventos, sin ventanas de fichas. */
export default async function LocaleLayout({ children, params }: Props) {
  const locale = resolveLocale((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations('common');
  // Solo los mensajes que usan todas las páginas viajan al cliente (i18n/clientMessages). Los textos
  // propios de las guías (`guides`) solo se traducen en el servidor: tampoco viajan.
  const messages = omitMessages(layoutClientMessages(await getMessages()), ['guides']);

  return (
    <html
      lang={htmlLang(locale)}
      className={`${inter.variable} ${spaceGrotesk.variable}`}
      suppressHydrationWarning
    >
      <head>
        <ThemeScript />
      </head>
      <body className="min-h-dvh font-sans antialiased">
        <NextIntlClientProvider messages={messages}>
          {/* «Agregar a Mi viaje» usa la interfaz HTTP de la zona web (spec 014 D-08; spec 015 D-07). */}
          <HttpTripActionsProvider>
            <SkipLink label={t('skipToContent')} />
            <TricolorStrip />
            <SiteHeader />
            <main id="contenido" tabIndex={-1} className="outline-none">
              {children}
            </main>
            <SiteFooter />
            {/* Web Vitals de cada página: panel de «Cómo está hecho» y RUM con la zona guias. */}
            <WebVitalsReporter />
            {/* Precarga por intención de las páginas de otras zonas (spec 014, FR-009). */}
            <SpeculationRules />
            {/* Asistente de viaje (spec 012): botón flotante; el panel se descarga por intención. */}
            <AssistantLauncher zone="guias" />
          </HttpTripActionsProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
