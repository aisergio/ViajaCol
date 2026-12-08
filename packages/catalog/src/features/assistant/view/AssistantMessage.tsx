'use client';

import { Button, cn } from '@viajacol/ui';
import { useTranslations } from 'next-intl';
import type { ChatTurn, TurnError } from '../model/assistantStore';
import { stripCitations } from '../viewmodel/useAssistantViewModel';
import { AssistantCard } from './AssistantCard';

const ERROR_KEYS = {
  limiteDia: 'errors.limiteDia',
  sitio: 'errors.sitio',
  noDisponible: 'errors.noDisponible',
  entrada: 'errors.entrada',
  red: 'errors.red',
  proveedor: 'errors.proveedor',
  tiempo: 'errors.tiempo',
} as const;

const RETRYABLE: ReadonlySet<TurnError['key']> = new Set(['red', 'proveedor', 'tiempo']);

/** Un turno de la conversación (View): texto sin marcas de cita, estado, error y tarjetas. */
export function AssistantMessage({ turn, onRetry }: { turn: ChatTurn; onRetry: () => void }) {
  const t = useTranslations('assistant');
  const isUser = turn.role === 'user';
  const text = isUser ? turn.content : stripCitations(turn.content);
  const error = turn.status === 'error' ? turn.error : null;

  return (
    <li className={cn('flex flex-col gap-2', isUser ? 'items-end' : 'items-start')}>
      <span className="sr-only">{isUser ? t('you') : t('assistant')}</span>
      {text || turn.status === 'streaming' ? (
        <p
          className={cn(
            'max-w-[90%] rounded-xl px-3 py-2 text-sm whitespace-pre-line',
            isUser ? 'bg-primary text-primary-foreground' : 'border border-line bg-background',
          )}
        >
          {text || <span aria-hidden="true">…</span>}
        </p>
      ) : null}
      {turn.status === 'incompleta' ? (
        <p className="text-xs text-muted">{t('incomplete')}</p>
      ) : null}
      {error ? (
        <div role="alert" className="flex max-w-[90%] flex-col items-start gap-2 text-sm">
          <p>
            {error.key === 'limite'
              ? t('errors.limite', { minutes: error.minutes })
              : t(ERROR_KEYS[error.key])}
          </p>
          {RETRYABLE.has(error.key) ? (
            <Button variant="secondary" onClick={onRetry}>
              {t('retry')}
            </Button>
          ) : null}
        </div>
      ) : null}
      {turn.cards.length > 0 ? (
        <section aria-label={t('suggestions')} className="w-full">
          <ul role="list" className="grid gap-2">
            {turn.cards.map((card) => (
              <AssistantCard key={`${card.kind}-${card.slug}`} card={card} />
            ))}
          </ul>
        </section>
      ) : null}
    </li>
  );
}
