'use client';

import { useLocale, useTranslations } from 'next-intl';
import { AddToTripButton } from '@viajacol/catalog/features/add-to-trip/view/AddToTripButton';
import { Link } from '@viajacol/shell/i18n/navigation';
import { formatDateRange, formatEditionRange } from '@viajacol/shell/lib/dates';
import type { Recommendation, RegionSuggestion } from '../model/recommend';
import type { ClimateStatus } from '../viewmodel/useRecommenderViewModel';
import { CreateTripFromRecommendation } from './CreateTripFromRecommendation';

type Props = {
  recommendation: Recommendation | null;
  climateStatus: ClimateStatus;
  climateMode: 'forecast' | 'typical' | null;
};

const KIND = { sitios: 'sitio', experiencias: 'experiencia' } as const;

function RegionClimate({
  region,
  mode,
}: {
  region: RegionSuggestion;
  mode: 'forecast' | 'typical' | null;
}) {
  const t = useTranslations('recommender');
  if (!region.climate || !mode) return null;
  // La lluvia es de la región entera (el modelo la calcula con todos sus lugares), no del primero.
  const { rain: chance, rainyDays } = region.climate;
  const rain =
    mode === 'forecast'
      ? chance != null
        ? `, ${t('results.rain', { value: chance })}`
        : ''
      : rainyDays != null
        ? `, ${t('results.rainyDays', { count: rainyDays })}`
        : '';
  return (
    <p className="mt-1 text-muted">
      {t(mode === 'forecast' ? 'results.climateForecast' : 'results.climateTypical', {
        max: region.climate.max,
        min: region.climate.min,
      })}{' '}
      ({t(`climates.${region.climate.floor}`)}){rain}
    </p>
  );
}

/** Sugerencias por región (spec 009, US1 y US2): cada una se lleva a «Mi viaje». */
export function RecommenderResults({ recommendation, climateStatus, climateMode }: Props) {
  const t = useTranslations('recommender');
  const locale = useLocale();

  if (!recommendation) {
    return (
      <p role="status" aria-live="polite">
        {t('results.loading')}
      </p>
    );
  }

  const dates = formatDateRange(recommendation.start, recommendation.end, locale);
  return (
    <div className="space-y-6">
      <div role="status" aria-live="polite" className="space-y-2">
        <p className="font-semibold">
          {t('results.summary', { count: recommendation.regions.length, dates })}
        </p>
        {climateStatus === 'unavailable' ? <p>{t('results.noClimate')}</p> : null}
        {!recommendation.exactClimate ? <p>{t('results.noExact')}</p> : null}
      </div>

      <CreateTripFromRecommendation recommendation={recommendation} />

      <ol className="space-y-8">
        {recommendation.regions.map((region) => (
          <li key={region.region} className="rounded-xl border border-line bg-surface p-5">
            <h3 className="font-display text-xl font-bold">{region.regionName}</h3>
            <RegionClimate region={region} mode={climateMode} />

            <h4 className="mt-4 font-semibold">{t('results.places')}</h4>
            <ul className="mt-2 grid gap-4 sm:grid-cols-2">
              {region.places.map((place) => (
                <li key={place.key} className="rounded-xl border border-line bg-background p-4">
                  <Link
                    href={`/${place.category}/${place.slug}`}
                    className="font-semibold underline-offset-4 hover:underline"
                  >
                    {place.name}
                  </Link>
                  {place.place ? <p className="text-sm text-muted">{place.place}</p> : null}
                  {place.climate ? (
                    <p className="text-sm text-muted">
                      {place.climate.max}° / {place.climate.min}°
                    </p>
                  ) : null}
                  <AddToTripButton
                    kind={KIND[place.category]}
                    slug={place.slug}
                    name={place.name}
                    compact
                  />
                </li>
              ))}
            </ul>

            {region.festivals.length ? (
              <>
                <h4 className="mt-6 font-semibold">{t('results.festivals')}</h4>
                <ul className="mt-2 grid gap-4 sm:grid-cols-2">
                  {region.festivals.map((festival) => (
                    <li
                      key={festival.slug}
                      className="rounded-xl border border-line bg-background p-4"
                    >
                      <p className="text-sm font-bold text-link">
                        {formatEditionRange(festival.edition.start, festival.edition.end, locale)}
                      </p>
                      <Link
                        href={`/fiestas/${festival.slug}`}
                        className="font-semibold underline-offset-4 hover:underline"
                      >
                        {festival.name}
                      </Link>
                      <AddToTripButton
                        kind="fiesta"
                        slug={festival.slug}
                        name={festival.name}
                        window={{ start: festival.edition.start, end: festival.edition.end }}
                        compact
                      />
                    </li>
                  ))}
                </ul>
              </>
            ) : null}

            {region.dishes.length ? (
              <>
                <h4 className="mt-6 font-semibold">{t('results.dishes')}</h4>
                <ul className="mt-2 grid gap-4 sm:grid-cols-2">
                  {region.dishes.map((dish) => (
                    <li key={dish.slug} className="rounded-xl border border-line bg-background p-4">
                      <Link
                        href={`/platos/${dish.slug}`}
                        className="font-semibold underline-offset-4 hover:underline"
                      >
                        {dish.name}
                      </Link>
                      <AddToTripButton kind="plato" slug={dish.slug} name={dish.name} compact />
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </li>
        ))}
      </ol>

      {climateMode ? <p className="text-sm text-muted">{t('results.source')}</p> : null}
    </div>
  );
}
