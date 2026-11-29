import { getCards, getDetail, getRegionName, REGION_SLUGS } from '@viajacol/content';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { PageTransition } from '@/components/catalog/PageTransition';
import type { LocaleProps } from '@/components/catalog/pages';
import { SectionIntro } from '@/components/layout/SectionIntro';
import { QueryProvider } from '@/components/providers/QueryProvider';
import { FestivalCalendar } from '@/features/festival-calendar/view/FestivalCalendar';
import { resolveLocale } from '@/i18n/locale';
import { buildAlternates } from '@/i18n/metadata';
import { Link } from '@/i18n/navigation';

export async function generateMetadata({ params }: LocaleProps): Promise<Metadata> {
  const locale = resolveLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: 'calendar' });
  return {
    title: t('title'),
    description: t('intro'),
    alternates: buildAlternates(locale, '/calendario'),
  };
}

/**
 * Calendario de fiestas (spec 005). La página es estática: el catálogo de fiestas viaja en el HTML y
 * las fechas de cada edición llegan en el cliente desde `/api/fiestas` (research D-04).
 */
export default async function Page({ params }: LocaleProps) {
  const locale = resolveLocale((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations('calendar');
  const festivals = getCards('fiestas', locale).map((card) => ({
    slug: card.slug,
    name: card.name,
    region: card.region,
    regionName: card.regionName,
    place: card.place,
    unesco: getDetail('fiestas', card.slug, locale)?.unesco ?? false,
  }));
  const regions = REGION_SLUGS.map((slug) => ({ slug, name: getRegionName(slug, locale) }));

  return (
    <PageTransition>
      <SectionIntro title={t('title')} intro={t('intro')} />
      <div className="mx-auto max-w-6xl px-4">
        <noscript>
          <p className="mb-6 rounded-xl border border-line bg-surface p-4">
            {t('noScript')}{' '}
            <Link href="/fiestas" className="font-semibold text-link underline underline-offset-4">
              {t('noScriptLink')}
            </Link>
          </p>
        </noscript>
        <NuqsAdapter>
          <QueryProvider>
            <FestivalCalendar festivals={festivals} regions={regions} />
          </QueryProvider>
        </NuqsAdapter>
      </div>
    </PageTransition>
  );
}
