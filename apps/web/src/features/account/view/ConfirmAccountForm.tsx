'use client';

import { TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ReactNode, useRef } from 'react';
import {
  type ConfirmAction,
  useConfirmAccountViewModel,
} from '../viewmodel/useConfirmAccountViewModel';

type Props = { action: ConfirmAction; signInHref: string };

const INPUT =
  'mt-2 block min-h-11 w-full rounded-md border border-line bg-background px-3 aria-[invalid=true]:border-2 aria-[invalid=true]:border-[var(--vc-flag-red)]';
const PRIMARY =
  'inline-flex min-h-11 items-center rounded-md bg-primary px-5 font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60';
const SECONDARY =
  'inline-flex min-h-11 items-center rounded-md border border-line px-5 font-semibold hover:bg-surface disabled:opacity-60';

function FieldError({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="mt-1 flex items-start gap-1.5 text-sm font-semibold">
      <TriangleAlert
        aria-hidden="true"
        className="mt-0.5 size-4 shrink-0 text-[var(--vc-flag-red)]"
      />
      {children}
    </p>
  );
}

/**
 * «Confirma tu cuenta» (US1, escenario 4): correo, código y «Enviar un código nuevo», que no exige el
 * código (`formNoValidate`). Cada error va junto a su campo; los generales y el aviso del envío, en una
 * región viva. Con la cuenta confirmada, el formulario da paso a «Entrar».
 */
export function ConfirmAccountForm({ action, signInHref }: Props) {
  const t = useTranslations('account.confirm');
  const formRef = useRef<HTMLFormElement>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);
  const vm = useConfirmAccountViewModel(action, formRef, doneRef);

  if (vm.confirmed) {
    return (
      <section aria-labelledby="cuenta-confirmada" className="rounded-lg border border-line p-6">
        <h2
          id="cuenta-confirmada"
          ref={doneRef}
          tabIndex={-1}
          className="font-display text-2xl font-bold"
        >
          {t('doneTitle')}
        </h2>
        <p className="mt-2">{vm.confirmed.alreadyConfirmed ? t('alreadyDone') : t('done')}</p>
        <a href={signInHref} className={`mt-6 ${PRIMARY}`}>
          {t('signIn')}
        </a>
      </section>
    );
  }

  const general = vm.error && !vm.emailInvalid && !vm.codeInvalid ? t(`errors.${vm.error}`) : null;
  const sent = vm.codeSent
    ? vm.codeSent.destination
      ? t('sent', { destination: vm.codeSent.destination })
      : t('sentGeneric')
    : null;

  return (
    <form
      ref={formRef}
      action={vm.formAction}
      className="space-y-5 rounded-lg border border-line p-6"
    >
      <div>
        <label htmlFor="confirmar-correo" className="block font-semibold">
          {t('email')}
        </label>
        <input
          id="confirmar-correo"
          name="correo"
          type="email"
          required
          maxLength={254}
          autoComplete="email"
          defaultValue={vm.email}
          aria-invalid={vm.emailInvalid || undefined}
          aria-describedby={vm.emailInvalid ? 'confirmar-correo-error' : undefined}
          className={`${INPUT} max-w-md`}
        />
        {vm.emailInvalid ? (
          <FieldError id="confirmar-correo-error">{t('errors.correo-invalido')}</FieldError>
        ) : null}
      </div>
      <div>
        <label htmlFor="confirmar-codigo" className="block font-semibold">
          {t('code')}
        </label>
        <p id="confirmar-codigo-ayuda" className="mt-1 text-sm text-muted">
          {t('codeHint')}
        </p>
        <input
          id="confirmar-codigo"
          name="codigo"
          type="text"
          required
          maxLength={12}
          inputMode="numeric"
          autoComplete="one-time-code"
          defaultValue={vm.code}
          aria-invalid={vm.codeInvalid || undefined}
          aria-describedby={
            vm.codeInvalid
              ? 'confirmar-codigo-ayuda confirmar-codigo-error'
              : 'confirmar-codigo-ayuda'
          }
          className={`${INPUT} max-w-48 tracking-widest`}
        />
        {vm.codeInvalid && vm.error ? (
          <FieldError id="confirmar-codigo-error">{t(`errors.${vm.error}`)}</FieldError>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          name="intencion"
          value="confirmar"
          disabled={vm.pending}
          className={PRIMARY}
        >
          {t('submit')}
        </button>
        <button
          type="submit"
          name="intencion"
          value="reenviar"
          formNoValidate
          disabled={vm.pending}
          className={SECONDARY}
        >
          {t('resend')}
        </button>
      </div>
      <p role="status" aria-live="polite" className="min-h-6 text-sm font-semibold">
        {vm.pending ? t('working') : (general ?? sent)}
      </p>
    </form>
  );
}
