'use client';

import { useLocale, useTranslations } from 'next-intl';
import { formatDateRange } from '@viajacol/shell/lib/dates';
import { useNextEditionViewModel } from '../viewmodel/useNextEditionViewModel';
import { CountdownText } from '@viajacol/shell/features/countdown/view/CountdownText';

/**
 * Próxima edición en la ficha de una fiesta (spec 005, US3). La línea tiene altura reservada: cuando
 * llegan los datos no mueve el botón «Agregar a Mi viaje» (FR-010). No usa `aria-live`: se lee al
 * recorrer la ficha, no cada minuto.
 */
export function NextEditionCountdown({ festival }: { festival: string }) {
  const vm = useNextEditionViewModel(festival);
  const t = useTranslations('countdown');
  const tCalendar = useTranslations('calendar');
  const locale = useLocale();

  return (
    <div className="mt-4 min-h-12 text-base" data-testid="proxima-edicion">
      {vm.status === 'ready' ? (
        <p>
          <span className="font-semibold">
            {t('nextEdition', {
              dates: formatDateRange(vm.edition.start, vm.edition.end, locale),
            })}
          </span>
          {vm.edition.status === 'estimated' ? (
            <span className="text-muted"> · {tCalendar('estimated')}</span>
          ) : null}
          <br />
          <span className="font-semibold text-link">
            <CountdownText value={vm.countdown} />
          </span>
          <span className="text-sm text-muted"> ({tCalendar('timeZone')})</span>
        </p>
      ) : null}
    </div>
  );
}
