import { CatalogCard } from '@viajacol/catalog/components/catalog/CatalogCard';
import { AddToTripButton } from '@viajacol/catalog/features/add-to-trip/view/AddToTripButton';
import { getTranslations } from 'next-intl/server';
import type { HighlightGroup } from '../model/guides';

/**
 * «Lo mejor de la región» (spec 015, research D-06): las tarjetas del catálogo compartido con su botón
 * «Agregar a Mi viaje». Las fichas son de otras zonas (web y eventos), así que el enlace de cada tarjeta
 * carga el documento completo; las fiestas muestran sus meses del catálogo, nunca fechas de ediciones.
 */
export async function GuideHighlights({ groups }: { groups: readonly HighlightGroup[] }) {
  const t = await getTranslations('guides.guide');

  return (
    <section aria-labelledby="lo-mejor" className="mx-auto mt-16 max-w-6xl px-4 pb-16">
      <h2 id="lo-mejor" className="font-display text-3xl font-bold">
        {t('highlights')}
      </h2>
      <p className="mt-3 max-w-2xl text-muted">{t('highlightsIntro')}</p>
      {groups.map((group) => (
        <div key={group.category} className="mt-10">
          <h3 className="font-display text-2xl font-bold">{t(`categories.${group.category}`)}</h3>
          <ul role="list" className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {group.cards.map((card) => (
              <li key={card.slug} className="flex flex-col">
                <div className="flex-1">
                  <CatalogCard card={card} headingLevel="h4" />
                </div>
                <AddToTripButton kind={group.kind} slug={card.slug} name={card.name} compact />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
