import { type Category, getCards, getDetail } from '@viajacol/content';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PageTransition } from '@viajacol/catalog/components/catalog/PageTransition';
import type { LocaleProps } from '@viajacol/catalog/components/catalog/pages';
import { SectionIntro } from '@viajacol/shell/components/layout/SectionIntro';
import { QueryProvider } from '@viajacol/shell/components/providers/QueryProvider';
import type { RecommenderCatalog, RecommenderPlace } from '@/features/recommender/model/recommend';
import { Recommender } from '@/features/recommender/view/Recommender';
import { resolveLocale } from '@viajacol/shell/i18n/locale';
import { buildAlternates } from '@viajacol/shell/i18n/metadata';

export async function generateMetadata({ params }: LocaleProps): Promise<Metadata> {
  const locale = resolveLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: 'recommender' });
  return {
    title: t('title'),
    description: t('intro'),
    alternates: buildAlternates(locale, '/recomendador'),
  };
}

/**
 * Recomendador (spec 009). La página es estática: lleva el catálogo que el asistente necesita y el
 * resto pasa en el navegador (la fecha de hoy, el clima y las ediciones; research D-07).
 */
export default async function Page({ params }: LocaleProps) {
  const locale = resolveLocale((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations('recommender');

  const places = (['sitios', 'experiencias'] as const satisfies readonly Category[]).flatMap(
    (category) =>
      getCards(category, locale).flatMap((card): RecommenderPlace[] =>
        card.region && card.regionName
          ? [
              {
                key: `${category}/${card.slug}`,
                category,
                slug: card.slug,
                name: card.name,
                region: card.region,
                regionName: card.regionName,
                place: card.place,
                kind: getDetail(category, card.slug, locale)?.kind ?? null,
              },
            ]
          : [],
      ),
  );
  const catalog: RecommenderCatalog = {
    places,
    festivals: getCards('fiestas', locale).flatMap((card) =>
      card.region && card.regionName
        ? [
            {
              slug: card.slug,
              name: card.name,
              region: card.region,
              regionName: card.regionName,
              place: card.place,
            },
          ]
        : [],
    ),
    dishes: getCards('platos', locale).flatMap((card) =>
      card.region ? [{ slug: card.slug, name: card.name, region: card.region }] : [],
    ),
  };

  return (
    <PageTransition>
      <SectionIntro title={t('title')} intro={t('intro')} />
      <div className="mx-auto max-w-4xl px-4 pb-16">
        <noscript>
          <p className="mb-6 rounded-xl border border-line bg-surface p-4">{t('noScript')}</p>
        </noscript>
        <QueryProvider>
          <Recommender catalog={catalog} />
        </QueryProvider>
      </div>
    </PageTransition>
  );
}
