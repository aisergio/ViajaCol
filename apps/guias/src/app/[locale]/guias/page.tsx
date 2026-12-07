import { PageTransition } from '@viajacol/catalog/components/catalog/PageTransition';
import { resolveLocale } from '@viajacol/shell/i18n/locale';
import { buildAlternates } from '@viajacol/shell/i18n/metadata';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { getFeaturedGuide, getGuideCards } from '@/features/guides/model/guides';
import { GuideIndex } from '@/features/guides/view/GuideIndex';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = resolveLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: 'guides.meta' });
  return {
    title: t('indexTitle'),
    description: t('indexDescription'),
    alternates: buildAlternates(locale, '/guias'),
  };
}

/** Índice de guías (spec 015, FR-001): estático, con las seis regiones del catálogo. */
export default async function GuidesPage({ params }: Props) {
  const locale = resolveLocale((await params).locale);
  setRequestLocale(locale);

  return (
    <PageTransition>
      <GuideIndex cards={getGuideCards(locale)} featured={getFeaturedGuide(locale)} />
    </PageTransition>
  );
}
