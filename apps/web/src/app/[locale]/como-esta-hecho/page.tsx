import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PageTransition } from '@viajacol/catalog/components/catalog/PageTransition';
import type { LocaleProps } from '@viajacol/catalog/components/catalog/pages';
import { ArchitectureDiagram } from '@/components/how-built/ArchitectureDiagram';
import { DevToolsLabs } from '@/components/how-built/DevToolsLabs';
import { withCode } from '@/components/how-built/withCode';
import { SectionIntro } from '@viajacol/shell/components/layout/SectionIntro';
import { RouteModesTable } from '@/features/route-modes/view/RouteModesTable';
import { LiveVitals } from '@viajacol/shell/features/web-vitals/view/LiveVitals';
import { resolveLocale } from '@viajacol/shell/i18n/locale';
import { buildAlternates } from '@viajacol/shell/i18n/metadata';

export async function generateMetadata({ params }: LocaleProps): Promise<Metadata> {
  const locale = resolveLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: 'howBuilt' });
  return {
    title: t('title'),
    description: t('intro'),
    alternates: buildAlternates(locale, '/como-esta-hecho'),
  };
}

/**
 * «Cómo está hecho» (spec 011). Página estática: el diagrama y los laboratorios vienen del servidor;
 * el panel de métricas y la tabla de rutas son las dos islas de cliente (research D-07).
 */
export default async function Page({ params }: LocaleProps) {
  const locale = resolveLocale((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations('howBuilt');

  return (
    <PageTransition>
      <SectionIntro title={t('title')} intro={t('intro')} />
      <div className="mx-auto max-w-6xl space-y-16 px-4 pb-16">
        <noscript>
          <p className="rounded-xl border border-line bg-surface p-4">{t('noScript')}</p>
        </noscript>
        <ArchitectureDiagram />
        <section aria-labelledby="metricas">
          <h2 id="metricas" className="font-display text-2xl font-bold md:text-3xl">
            {t('vitals.title')}
          </h2>
          <p className="mt-2 max-w-3xl text-muted">{t('vitals.intro')}</p>
          <LiveVitals />
          <p className="mt-4 max-w-3xl text-sm text-muted">{withCode(t('vitals.rum'))}</p>
        </section>
        <section aria-labelledby="rutas">
          <h2 id="rutas" className="font-display text-2xl font-bold md:text-3xl">
            {t('routes.title')}
          </h2>
          <p className="mt-2 max-w-3xl text-muted">{withCode(t('routes.intro'))}</p>
          {/* La tabla trae su propio QueryProvider en un chunk diferido (RouteModesContent). */}
          <RouteModesTable />
        </section>
        <DevToolsLabs />
      </div>
    </PageTransition>
  );
}
