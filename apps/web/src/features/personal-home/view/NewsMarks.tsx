'use client';

import { useTranslations } from 'next-intl';
import { useNewsBadgeViewModel, useNewsViewModel } from '../viewmodel/useNewsViewModel';

/**
 * Marca «Nuevo» de una noticia (spec 010, US4). Va en posición absoluta sobre la foto de la tarjeta:
 * aparecer o no aparecer no mueve nada (research D-05).
 */
export function NewsBadge({ date }: { date: string }) {
  const t = useTranslations('home.news');
  const isNew = useNewsBadgeViewModel(date);
  if (!isNew) return null;
  return (
    <span className="pointer-events-none absolute top-3 left-3 z-10 rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground shadow">
      {t('new')}
    </span>
  );
}

/** Aviso «N novedades desde tu última visita». Registra la visita al montar. */
export function NewsNotice({ dates }: { dates: string[] }) {
  const t = useTranslations('home.news');
  const { count } = useNewsViewModel(dates);
  return (
    <p role="status" className="mt-1 text-sm font-semibold text-link">
      {count > 0 ? t('since', { count }) : null}
    </p>
  );
}
