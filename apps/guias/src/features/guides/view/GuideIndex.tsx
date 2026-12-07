import { CatalogPhoto } from '@viajacol/catalog/components/catalog/CatalogPhoto';
import { IntentLink } from '@viajacol/shell/components/IntentLink';
import { SectionIntro } from '@viajacol/shell/components/layout/SectionIntro';
import { getTranslations } from 'next-intl/server';
import type { GuideCard } from '../model/guides';

const SIZES = '(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw';

/** Índice de las guías (spec 015, US1): una tarjeta por región, con la foto y el resumen del catálogo. */
export async function GuideIndex({ cards }: { cards: readonly GuideCard[] }) {
  const t = await getTranslations('guides.index');

  return (
    <>
      <SectionIntro title={t('title')} intro={t('intro')} />
      <div className="mx-auto max-w-6xl px-4 pb-16">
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
                    transitionName={`guide-photo-${card.region}`}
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
