import { getTranslations } from 'next-intl/server';
import { IntentLink } from '../IntentLink';
import { Link } from '../../i18n/navigation';
import { TricolorStrip } from './TricolorStrip';

export async function SiteFooter() {
  const t = await getTranslations('footer');
  const tc = await getTranslations('account.confirm');
  const tCalendar = await getTranslations('calendar');
  const tMap = await getTranslations('siteMap');
  const link = 'font-semibold text-link underline underline-offset-4';

  return (
    <footer className="mt-16 border-t border-line bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-muted">
        <p className="font-display text-base font-semibold text-foreground">Viaja Colombia</p>
        <p>{t('project')}</p>
        <p>
          {t('license')} {t('credits')}
        </p>
        <p className="flex flex-wrap gap-x-6 gap-y-2">
          <Link href="/creditos" className={link}>
            {t('creditsLink')}
          </Link>
          {/* Calendario de fiestas (spec 005, FR-001). */}
          <IntentLink href="/calendario" className={link}>
            {tCalendar('title')}
          </IntentLink>
          {/* «Cómo está hecho» (spec 011): en el menú principal no cabe (spec 009, research D-09). */}
          <IntentLink href="/como-esta-hecho" className={link}>
            {t('howBuilt')}
          </IntentLink>
          {/* Mapa de sitios (spec 008): el menú principal no tiene espacio (spec 009, D-09). */}
          <IntentLink href="/mapa" className={link}>
            {tMap('footerLink')}
          </IntentLink>
          <a
            href="https://github.com/aisergio/ViajaCol"
            className={link}
            rel="noopener noreferrer"
            target="_blank"
          >
            {t('repo')}
          </a>
          {/* Para quien no vio dónde escribir el código al registrarse (research D-11). */}
          <IntentLink href="/cuenta/confirmar" className={link}>
            {tc('link')}
          </IntentLink>
          {/* Guías por región: la zona del equipo de guías (spec 015, FR-010). */}
          <IntentLink href="/guias" className={link}>
            {t('guides')}
          </IntentLink>
        </p>
      </div>
      <TricolorStrip />
    </footer>
  );
}
