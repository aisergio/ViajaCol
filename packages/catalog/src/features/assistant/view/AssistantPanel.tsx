'use client';

import type { AssistantZone } from '@viajacol/contracts/asistente';
import { Button } from '@viajacol/ui';
import { X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { type KeyboardEvent, useEffect, useRef } from 'react';
import { useAssistantViewModel } from '../viewmodel/useAssistantViewModel';
import { AssistantMessage } from './AssistantMessage';

const EXAMPLES = ['examples.one', 'examples.two', 'examples.three'] as const;
const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

type Props = { zone: AssistantZone; onClose: () => void };

/**
 * Panel del asistente (spec 012, FR-002; View). Se descarga solo cuando alguien muestra intención de usarlo.
 * Es un diálogo: el foco entra al campo, `Esc` lo cierra, `Tab` no se escapa y la respuesta se anuncia completa
 * al terminar. No es un `<dialog>` modal nativo porque dejaría inerte el diálogo de «Agregar a Mi viaje», que
 * se abre en un portal fuera del panel.
 */
export function AssistantPanel({ zone, onClose }: Props) {
  const t = useTranslations('assistant');
  const locale = useLocale() === 'en' ? 'en' : 'es';
  const vm = useAssistantViewModel({ locale, zone });
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  // Cuerpos con llaves: en Chrome reciente `scrollIntoView()` devuelve una promesa, y un efecto que devuelve
  // algo que no es una función rompe el desmontaje de React («destroy is not a function»).
  useEffect(() => {
    inputRef.current?.focus();
  }, []);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [vm.turns]);

  // `Esc` cierra el panel aunque el foco haya quedado en el documento (por ejemplo, tras pulsar «Enviar»), pero
  // no cuando lo recibe otro diálogo, como el de «Agregar a Mi viaje», que se cierra solo.
  useEffect(() => {
    function onDocumentKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key !== 'Escape') return;
      const other = (event.target as Element | null)?.closest?.(
        '[role="dialog"], [role="alertdialog"]',
      );
      if (other && other !== panelRef.current) return;
      onClose();
    }
    document.addEventListener('keydown', onDocumentKeyDown);
    return () => {
      document.removeEventListener('keydown', onDocumentKeyDown);
    };
  }, [onClose]);

  /** Envía y deja el foco en el campo, listo para la siguiente pregunta. */
  function submit(text?: string) {
    vm.send(text);
    inputRef.current?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    // Los eventos de React suben también desde los portales: el diálogo de «Agregar a Mi viaje» maneja los suyos.
    if (event.key !== 'Tab' || !panelRef.current?.contains(event.target as Node)) return;
    const items = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const first = items[0];
    const last = items.at(-1);
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="asistente-titulo"
      onKeyDown={onKeyDown}
      className="fixed inset-0 z-50 flex flex-col bg-surface text-foreground shadow-2xl sm:inset-auto sm:right-4 sm:bottom-20 sm:h-[min(36rem,calc(100dvh-7rem))] sm:w-[26rem] sm:rounded-xl sm:border sm:border-line print:hidden"
    >
      <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-2">
        <h2 id="asistente-titulo" className="font-display text-lg font-bold">
          {t('title')}
        </h2>
        <div className="flex items-center gap-1">
          {vm.turns.length > 0 ? (
            <Button variant="ghost" onClick={vm.newConversation}>
              {t('newConversation')}
            </Button>
          ) : null}
          <Button variant="ghost" size="icon" onClick={onClose} aria-label={t('close')}>
            <X aria-hidden="true" className="size-5" />
          </Button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-3">
        {vm.turns.length === 0 ? (
          <div className="flex flex-col gap-3">
            <p>{t('greeting')}</p>
            <p className="text-sm font-semibold">{t('examplesLabel')}</p>
            <ul role="list" className="flex flex-col gap-2">
              {EXAMPLES.map((key) => (
                <li key={key}>
                  <Button
                    variant="secondary"
                    className="w-full justify-start text-left font-normal"
                    onClick={() => submit(t(key))}
                  >
                    {t(key)}
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <ol role="list" className="flex flex-col gap-4">
            {vm.turns.map((turn) => (
              <AssistantMessage key={turn.id} turn={turn} onRetry={vm.retry} />
            ))}
          </ol>
        )}
        <div ref={endRef} />
      </div>

      <form
        className="border-t border-line px-4 py-3"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <label htmlFor="asistente-pregunta" className="sr-only">
          {t('inputLabel')}
        </label>
        <div className="flex items-end gap-2">
          <textarea
            id="asistente-pregunta"
            ref={inputRef}
            rows={2}
            value={vm.input}
            maxLength={vm.maxChars}
            placeholder={t('placeholder')}
            aria-describedby="asistente-aviso"
            onChange={(event) => vm.setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                submit();
              }
            }}
            className="min-h-11 flex-1 resize-none rounded-md border border-line bg-background px-3 py-2 text-sm focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-(--vc-focus)"
          />
          <Button type="submit" disabled={!vm.canSend}>
            {t('send')}
          </Button>
        </div>
        <p id="asistente-aviso" className="mt-2 text-xs text-muted">
          {t('disclaimer')}
        </p>
      </form>

      <div aria-live="polite" className="sr-only">
        {vm.announcement?.kind === 'answering'
          ? t('answering')
          : vm.announcement?.kind === 'answer'
            ? vm.announcement.text
            : ''}
      </div>
    </div>
  );
}

export default AssistantPanel;
