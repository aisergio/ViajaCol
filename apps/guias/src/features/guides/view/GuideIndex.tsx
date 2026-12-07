import { CatalogPhoto } from '@viajacol/catalog/components/catalog/CatalogPhoto';
import { IntentLink } from '@viajacol/shell/components/IntentLink';
import { SectionIntro } from '@viajacol/shell/components/layout/SectionIntro';
import { getTranslations } from 'next-intl/server';
import type { GuideCard } from '../model/guides';

const SIZES = '(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw';

type Props = {
  cards: readonly GuideCard[];
  /** Aviso «Guía destacada» (demo de despliegue independiente, spec 015 D-11). */
  featured?: { card: GuideCard; note: string } | null;
};

/** Índice de las guías (spec 015, US1): una tarjeta por región, con la foto y el resumen del catálogo. */
export async function GuideIndex({ cards, featured = null }: Props) {
  const t = await getTranslations('guides.index');

  return (
    <>
      <SectionIntro title={t('title')} intro={t('intro')} />
      <div className="mx-auto max-w-6xl px-4 pb-16">
        {featured ? (
          <section
            aria-labelledby="guia-destacada"
            className="mb-8 rounded-xl border border-line border-l-4 border-l-flag-yellow bg-surface p-5 md:flex md:items-center md:justify-between md:gap-6"
          >
            <div>
              <h2
                id="guia-destacada"
                className="text-sm font-semibold tracking-wide text-link uppercase"
              >
                {t('featured')}
              </h2>
              <p className="mt-1 font-display text-2xl font-bold">{featured.card.name}</p>
              <p className="mt-2 text-muted">{featured.note}</p>
            </div>
            <IntentLink
              href={featured.card.href}
              transitionTypes={['nav-forward']}
              className="mt-4 inline-flex min-h-11 shrink-0 items-center rounded-md bg-primary px-5 font-semibold text-primary-foreground hover:opacity-90 md:mt-0"
            >
              {t('featuredLink', { region: featured.card.name })}
            </IntentLink>
          </section>
        ) : null}
        <ul
          role="list"
          aria-label={t('listLabel')}
          className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
        >
          {cards.map((card, index) => (
            <li key={card.region}>
              <article className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-sm transition-shadow hover:shadow-lg has-[a:focus-visible]:outline-3 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-(--vc-focus)">
                <div className="aspect-4/3 overflow-hidden bg-line">
                  <CatalogPhoto
                    photo={card.photo}
                    sizes={SIZES}
                    priority={index === 0}
                    fallbackLabel={card.name}
                    className="transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <h2 className="font-display text-xl leading-tight font-bold">
                    {/* La guía es de esta misma zona: navegación interna con precarga por intención. */}
                    <IntentLink
                      href={card.href}
                      transitionTypes={['nav-forward']}
                      className="outline-none after:absolute after:inset-0 after:content-['']"
                    >
                      {card.name}
                    </IntentLink>
                  </h2>
                  <p className="text-sm text-muted">{card.summary}</p>
                </div>
              </article>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
