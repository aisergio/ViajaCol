import { dehydrate, HydrationBoundary, QueryClient } from '@tanstack/react-query';
import { getCards, getDetail, getRegionName, REGION_SLUGS } from '@viajacol/content';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { PageTransition } from '@viajacol/catalog/components/catalog/PageTransition';
import type { LocaleProps } from '@viajacol/catalog/components/catalog/pages';
import { SectionIntro } from '@viajacol/shell/components/layout/SectionIntro';
import { QueryProvider } from '@viajacol/shell/components/providers/QueryProvider';
import { editionsQuery } from '@/features/festival-calendar/model/editionsQuery';
import { FestivalCalendar } from '@/features/festival-calendar/view/FestivalCalendar';
import { resolveLocale } from '@viajacol/shell/i18n/locale';
import { buildAlternates } from '@viajacol/shell/i18n/metadata';
import { Link } from '@viajacol/shell/i18n/navigation';
import { todayInColombia } from '@viajacol/shell/lib/dates';
import { loadCalendarEditions } from '@/server/festival-services';

/**
 * La página se regenera como máximo cada hora (ISR, research D-11). Con `expireTime` de una hora
 * (`next.config.ts`) sale con `s-maxage=3600`, así que CloudFront la guarda una hora, igual que
 * `/api/fiestas`, y una copia más vieja se regenera antes de responder.
 */
export const revalidate = 3600;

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
 * Calendario de fiestas (spec 005). El servidor lo dibuja con las ediciones de la tabla (en el build,
 * con la semilla) y el HTML ya trae los meses y las tarjetas (SC-002). TanStack Query arranca en el
 * cliente con esos mismos datos (`HydrationBoundary`) y los refresca desde `/api/fiestas` cuando
 * tienen más de una hora (research D-04 y D-11).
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

  const queryClient = new QueryClient();
  queryClient.setQueryData(editionsQuery.queryKey, await loadCalendarEditions());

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
            <HydrationBoundary state={dehydrate(queryClient)}>
              <FestivalCalendar
                festivals={festivals}
                regions={regions}
                today={todayInColombia(new Date())}
              />
            </HydrationBoundary>
          </QueryProvider>
        </NuqsAdapter>
      </div>
    </PageTransition>
  );
}
