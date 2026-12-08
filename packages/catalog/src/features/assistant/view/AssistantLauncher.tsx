'use client';

import type { AssistantZone } from '@viajacol/contracts/asistente';
import { MessageCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ComponentType, useCallback, useRef, useState } from 'react';

type PanelProps = { zone: AssistantZone; onClose: () => void };

/**
 * Botón flotante del asistente (spec 012, FR-001 y FR-004; research D-08). Cada zona lo monta en su layout,
 * dentro de su proveedor de Mi viaje. El panel (store, servicio y vista) se descarga solo con la intención:
 * al pasar el puntero, enfocar o pulsar el botón, así que no pesa en la carga de ninguna página.
 */
export function AssistantLauncher({ zone }: { zone: AssistantZone }) {
  const t = useTranslations('assistant');
  const [open, setOpen] = useState(false);
  const [Panel, setPanel] = useState<ComponentType<PanelProps> | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const loading = useRef(false);

  const load = useCallback(() => {
    if (loading.current) return;
    loading.current = true;
    void import('./AssistantPanel')
      .then((module) => setPanel(() => module.AssistantPanel))
      .catch(() => {
        loading.current = false;
      });
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    buttonRef.current?.focus();
  }, []);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={t('open')}
        aria-haspopup="dialog"
        aria-expanded={open}
        onPointerEnter={load}
        onFocus={load}
        onClick={() => {
          load();
          setOpen((value) => !value);
        }}
        className="fixed right-4 bottom-4 z-40 inline-flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-(--vc-focus) motion-reduce:transition-none motion-reduce:hover:scale-100 print:hidden"
      >
        <MessageCircle aria-hidden="true" className="size-6" />
      </button>
      {open && Panel ? <Panel zone={zone} onClose={close} /> : null}
    </>
  );
}
