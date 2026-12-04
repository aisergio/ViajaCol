'use client';

import { cn } from '@viajacol/ui';
import { Plus } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import type { DraftAddResult, DraftKind } from '../../trip-draft/model/draftStore';
import { Link } from '@viajacol/shell/i18n/navigation';
import type { EditionWindow } from '../viewmodel/useAddToTripDialogViewModel';
import { useAddToTripViewModel } from '../viewmodel/useAddToTripViewModel';

// El diálogo solo se descarga cuando alguien con sesión lo abre (research D-06).
const AddToTripDialog = dynamic(() => import('./AddToTripDialog'), { ssr: false });

type Props = {
  kind: DraftKind;
  slug: string;
  name: string;
  /** Fechas de la edición: el diálogo propone el viaje y el día que coinciden (spec 005, US4). */
  window?: EditionWindow | null;
  /** En las tarjetas del calendario, con menos margen arriba. */
  compact?: boolean;
};

const DRAFT_MESSAGE: Record<
  DraftAddResult,
  'add.addedDraft' | 'add.duplicateDraft' | 'add.limitDraft'
> = {
  added: 'add.addedDraft',
  duplicate: 'add.duplicateDraft',
  limit: 'add.limitDraft',
};

/** «Agregar a Mi viaje» en las fichas del catálogo (US2, US5). */
export function AddToTripButton({ kind, slug, name, window = null, compact = false }: Props) {
  const t = useTranslations('trip');
  const { state, start, close } = useAddToTripViewModel({ kind, slug, name });

  return (
    <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-2', compact ? 'mt-3' : 'mt-6')}>
      <button
        type="button"
        onClick={start}
        aria-haspopup="dialog"
        className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-5 font-semibold text-primary-foreground hover:opacity-90"
      >
        <Plus aria-hidden="true" className="size-4" />
        {t('add.button')}
      </button>
      <p role="status" aria-live="polite" className="text-sm font-semibold">
        {state.phase === 'draft' ? (
          <>
            {t(DRAFT_MESSAGE[state.result])}{' '}
            <Link href="/mi-viaje" className="text-link underline">
              {t('add.openTrip')}
            </Link>
          </>
        ) : null}
      </p>
      {state.phase === 'dialog' ? (
        <AddToTripDialog kind={kind} slug={slug} name={name} window={window} onClose={close} />
      ) : null}
    </div>
  );
}
