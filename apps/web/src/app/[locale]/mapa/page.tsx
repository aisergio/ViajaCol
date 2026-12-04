import { getRegionName, REGION_SLUGS } from '@viajacol/content';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { PageTransition } from '@viajacol/catalog/components/catalog/PageTransition';
import { SectionIntro } from '@viajacol/shell/components/layout/SectionIntro';
import { getMapSites, MAP_SIZE } from '@/features/site-map/model/mapSites';
import { MapPoster } from '@/features/site-map/view/MapPoster';
import { SiteMapSection } from '@/features/site-map/view/SiteMapSection';
import { resolveLocale } from '@viajacol/shell/i18n/locale';
import { buildAlternates } from '@viajacol/shell/i18n/metadata';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = resolveLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: 'siteMap' });
  return {
    title: t('title'),
    description: t('intro'),
    alternates: buildAlternates(locale, '/mapa'),
  };
}

/**
 * Mapa de sitios (spec 008). Página estática: el póster y la lista llegan en el HTML; los filtros y la
 * selección viven en la URL, y el 3D se descarga solo si se pide.
 */
export default async function MapPage({ params }: Props) {
  const locale = resolveLocale((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations('siteMap');
  const regions = REGION_SLUGS.map((slug) => ({ slug, name: getRegionName(slug, locale) }));

  return (
    <PageTransition>
      <SectionIntro title={t('title')} intro={t('intro')} />
      <NuqsAdapter>
        <SiteMapSection
          sites={getMapSites(locale)}
          regions={regions}
          basemap={<MapPoster />}
          width={MAP_SIZE.width}
          height={MAP_SIZE.height}
        />
      </NuqsAdapter>
    </PageTransition>
  );
}
