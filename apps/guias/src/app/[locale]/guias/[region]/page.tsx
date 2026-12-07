import { OG_SIZE, ogImagePath } from '@viajacol/catalog/components/catalog/og-path';
import { PageTransition } from '@viajacol/catalog/components/catalog/PageTransition';
import { resolveLocale } from '@viajacol/shell/i18n/locale';
import { buildAlternates } from '@viajacol/shell/i18n/metadata';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { getGuide, getGuideRegions } from '@/features/guides/model/guides';
import { GuideArticle } from '@/features/guides/view/GuideArticle';

type Props = { params: Promise<{ locale: string; region: string }> };

// Las seis guías se generan al compilar (spec 015, research D-03). Sin `dynamicParams = false` a
// propósito: con él, Next.js responde una región desconocida con el 404 global, sin shell; así la página
// llama a notFound() y el 404 sale de `[locale]/not-found`, con el aspecto del sitio (FR-007).
export function generateStaticParams() {
  return getGuideRegions().map((region) => ({ region }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: raw, region } = await params;
  const locale = resolveLocale(raw);
  const guide = getGuide(region, locale);
  if (!guide) return {};
  const t = await getTranslations({ locale, namespace: 'guides.meta' });
  const tMeta = await getTranslations({ locale, namespace: 'meta' });
  const title = t('guideTitle', { region: guide.name });
  const description = t('guideDescription', { region: guide.name });
  // La vista previa para redes es la de la región, que sirve la zona web (spec 004): es solo una URL.
  const image = {
    url: ogImagePath('regiones', locale, guide.region),
    ...OG_SIZE,
    alt: guide.photo?.alt ?? guide.name,
    type: 'image/jpeg',
  };
  return {
    title,
    description,
    alternates: buildAlternates(locale, `/guias/${guide.region}`),
    openGraph: {
      type: 'article',
      siteName: tMeta('siteName'),
      title,
      description,
      locale: locale === 'es' ? 'es_CO' : 'en_US',
      images: [image],
    },
    twitter: { card: 'summary_large_image', title, description, images: [image.url] },
  };
}

/** Guía de una región (spec 015, US1 y US2). */
export default async function GuidePage({ params }: Props) {
  const { locale: raw, region } = await params;
  const locale = resolveLocale(raw);
  setRequestLocale(locale);
  const guide = getGuide(region, locale);
  if (!guide) notFound();

  return (
    <PageTransition>
      <GuideArticle guide={guide} />
    </PageTransition>
  );
}
