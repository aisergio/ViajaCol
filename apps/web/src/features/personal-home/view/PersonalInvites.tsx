import { useTranslations } from 'next-intl';
// Precarga solo con intención: en la portada, una precarga al entrar en pantalla bajaría el JavaScript
// del calendario y del recomendador para todos los visitantes (spec 004, D-11).
import { IntentLink as Link } from '@viajacol/shell/components/IntentLink';
import {
  FESTIVALS_CARD_ID,
  PRIMARY_LINK,
  PersonalCard,
  TEXT_LINK,
  TRIP_CARD_ID,
} from './PersonalCard';

/** «Tu próximo viaje» sin sesión ni borrador: invita al recomendador y a «Mi viaje». */
export function TripInvite() {
  const t = useTranslations('home.personal');
  return (
    <PersonalCard id={TRIP_CARD_ID} title={t('trip.title')}>
      <p className="text-muted">{t('trip.invite')}</p>
      <div className="mt-auto flex flex-wrap items-center gap-4 pt-2">
        <Link href="/recomendador" className={PRIMARY_LINK}>
          {t('trip.ideas')}
        </Link>
        <Link href="/mi-viaje" className={TEXT_LINK}>
          {t('trip.goToTrips')}
        </Link>
      </div>
    </PersonalCard>
  );
}

/** «Fiestas en tus fechas» sin viaje con fechas: invita al calendario. */
export function FestivalsInvite() {
  const t = useTranslations('home.personal');
  return (
    <PersonalCard id={FESTIVALS_CARD_ID} title={t('festivals.title')}>
      <p className="text-muted">{t('festivals.invite')}</p>
      <div className="mt-auto pt-2">
        <Link href="/calendario" className={TEXT_LINK}>
          {t('festivals.inviteCalendar')}
        </Link>
      </div>
    </PersonalCard>
  );
}

/**
 * Lo que trae el HTML estático de la portada (spec 010, FR-002): el estado sin sesión ni borrador.
 * Es el mismo para todos los visitantes, así que la página sigue en la caché de CloudFront.
 */
export function PersonalInvites() {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <TripInvite />
      <FestivalsInvite />
    </div>
  );
}
