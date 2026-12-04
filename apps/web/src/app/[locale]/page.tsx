import { getCards, getFeatured, getHomePhoto, REGION_CATEGORIES } from '@viajacol/content';
import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { CatalogGrid } from '@viajacol/catalog/components/catalog/CatalogGrid';
import { CatalogPhoto } from '@viajacol/catalog/components/catalog/CatalogPhoto';
import { PageTransition } from '@viajacol/catalog/components/catalog/PageTransition';
import { PhotoCredit } from '@viajacol/catalog/components/catalog/PhotoCredit';
import { signInHref } from '@viajacol/shell/features/account/model/session';
import { NewsBadge, NewsNotice } from '@/features/personal-home/view/NewsMarks';
import { PersonalHome } from '@/features/personal-home/view/PersonalHome';
import { PersonalInvites } from '@/features/personal-home/view/PersonalInvites';
import { resolveLocale } from '@viajacol/shell/i18n/locale';
import { buildAlternates } from '@viajacol/shell/i18n/metadata';
import { Link } from '@viajacol/shell/i18n/navigation';
import { homeFor } from '@/server/auth/return-path';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = resolveLocale((await params).locale);
  return { alternates: buildAlternates(locale, '/') };
}

/**
 * Secciones bajo el primer pantallazo: el navegador no las maqueta ni las pinta hasta que se acercan
 * (spec 004, D-11). La altura reservada se ajusta sola a la real una vez que se dibujan (`auto`).
 */
const BELOW_FOLD = '[content-visibility:auto] [contain-intrinsic-size:auto_900px]';

/**
 * Portada (spec 004, US5; spec 010): presentación, franja «Para ti», accesos a las seis regiones,
 * destacados por categoría y noticias. El HTML es el mismo para todos y sigue estático en la caché de
 * CloudFront: lo personal (próximo viaje, fiestas en sus fechas, borrador y novedades) llega después
 * de hidratar, desde islas de cliente (research D-01 de la spec 010).
 */
export default async function HomePage({ params }: Props) {
  const locale = resolveLocale((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations('home');
  const tSections = await getTranslations('sections');
  // Foto propia del equipo: el Parador Turístico Sombrero Vueltiao, en el Atlántico.
  const hero = getHomePhoto(locale);
  const regions = getCards('regiones', locale);
  const featured = getFeatured(locale);
  // Nombre y lugar de las 24 fiestas: el bloque personal los usa sin descargar el catálogo (D-04).
  const festivalNames = Object.fromEntries(
    getCards('fiestas', locale).map((card) => [card.slug, { name: card.name, place: card.place }]),
  );
  const newsDates = getCards('noticias', locale).flatMap((card) => (card.date ? [card.date] : []));
  const newsBadges = Object.fromEntries(
    featured.noticias.map((card) => [
      card.slug,
      card.date ? <NewsBadge key={card.slug} date={card.date} /> : null,
    ]),
  );
  const button =
    'inline-flex min-h-11 items-center rounded-md px-5 text-sm font-semibold transition-opacity hover:opacity-90';

  return (
    // El bloque personal y las novedades usan `home`, que el layout del idioma no manda al cliente
    // (i18n/clientMessages): este proveedor hereda el catálogo completo.
    <NextIntlClientProvider>
      <PageTransition>
        <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 pt-10 pb-8 md:grid-cols-2 md:pt-16">
          <div>
            <p className="text-sm font-semibold tracking-wide text-link uppercase">
              {t('eyebrow')}
            </p>
            <h1 className="mt-3 font-display text-5xl font-bold tracking-tight md:text-7xl">
              {t('title')}
            </h1>
            <p className="mt-5 max-w-xl text-xl text-muted">{t('tagline')}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/sitios" className={`${button} bg-primary text-primary-foreground`}>
                {t('ctaPrimary')}
              </Link>
              <Link
                href="/fiestas"
                className={`${button} border border-line bg-surface text-foreground`}
              >
                {t('ctaSecondary')}
              </Link>
            </div>
          </div>
          <figure>
            <div className="aspect-4/3 overflow-hidden rounded-xl bg-line shadow-xl">
              {/*
               * En teléfonos (hasta 2×) se pide la variante de 480 px y no la de 960: es la foto LCP
               * de la portada y comparte la red con el JavaScript inicial (research D-11).
               */}
              <CatalogPhoto
                photo={hero.photo}
                sizes="(min-width: 1152px) 560px, (min-width: 768px) 50vw, 240px"
                priority
                fallbackLabel={hero.place}
              />
            </div>
            <figcaption className="mt-2">
              <p className="text-sm text-muted">{hero.place}</p>
              <PhotoCredit credit={hero.photo.credit} name={hero.place} />
            </figcaption>
          </figure>
        </section>

        <section aria-labelledby="para-ti" className="mx-auto max-w-6xl px-4 py-8">
          <h2 id="para-ti" className="font-display text-3xl font-bold">
            {t('personal.title')}
          </h2>
          <div className="mt-6">
            <PersonalHome
              invites={<PersonalInvites />}
              festivalNames={festivalNames}
              signInHref={signInHref(locale, `${homeFor(locale)}/mi-viaje`)}
            />
          </div>
        </section>

        <section
          aria-labelledby="regiones"
          className={`${BELOW_FOLD} mx-auto max-w-6xl px-4 py-10`}
        >
          <h2 id="regiones" className="font-display text-3xl font-bold">
            {t('regionsTitle')}
          </h2>
          <p className="mt-2 max-w-2xl text-muted">{t('regionsIntro')}</p>
          <div className="mt-6">
            <CatalogGrid cards={regions} headingLevel="h3" />
          </div>
        </section>

        {REGION_CATEGORIES.map((category) => (
          <section
            key={category}
            aria-labelledby={`destacados-${category}`}
            className={`${BELOW_FOLD} mx-auto max-w-6xl px-4 py-8`}
          >
            <div className="flex items-end justify-between gap-4">
              <h2 id={`destacados-${category}`} className="font-display text-3xl font-bold">
                {tSections(`${category}.title`)}
              </h2>
              <Link
                href={`/${category}`}
                className="inline-flex min-h-11 items-center text-sm font-semibold text-link underline underline-offset-4"
              >
                {t('seeAll')}
                <span className="sr-only">: {tSections(`${category}.title`)}</span>
              </Link>
            </div>
            <div className="mt-6">
              <CatalogGrid cards={featured[category]} headingLevel="h3" />
            </div>
          </section>
        ))}

        <section aria-labelledby="noticias" className={`${BELOW_FOLD} mx-auto max-w-6xl px-4 py-8`}>
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 id="noticias" className="font-display text-3xl font-bold">
                {t('newsTitle')}
              </h2>
              <NewsNotice dates={newsDates} />
            </div>
            <Link
              href="/noticias"
              className="inline-flex min-h-11 items-center text-sm font-semibold text-link underline underline-offset-4"
            >
              {t('seeAll')}
              <span className="sr-only">: {t('newsTitle')}</span>
            </Link>
          </div>
          <div className="mt-6">
            <CatalogGrid cards={featured.noticias} headingLevel="h3" badges={newsBadges} />
          </div>
        </section>
      </PageTransition>
    </NextIntlClientProvider>
  );
}
