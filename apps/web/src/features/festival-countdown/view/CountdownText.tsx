'use client';

import { useLocale, useTranslations } from 'next-intl';
import { formatDate } from '@viajacol/shell/lib/dates';
import type { Countdown } from '../model/countdown';

/** Texto de la cuenta regresiva (View). Una fiesta que ya terminó no muestra nada. */
export function CountdownText({ value }: { value: Countdown }) {
  const t = useTranslations('countdown');
  const locale = useLocale();
  switch (value.kind) {
    case 'days':
      return t('days', { count: value.count });
    case 'hours':
      return t('hours', { count: value.count });
    case 'ongoing':
      return t('ongoing', { end: formatDate(value.end, locale) });
    default:
      return null;
  }
}
