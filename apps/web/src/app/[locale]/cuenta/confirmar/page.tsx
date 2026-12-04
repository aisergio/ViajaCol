import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { signInHref } from '@viajacol/shell/features/account/model/session';
import { ConfirmAccountForm } from '@/features/account/view/ConfirmAccountForm';
import { resolveLocale } from '@viajacol/shell/i18n/locale';
import { confirmarCuenta } from './actions';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = resolveLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: 'account.confirm' });
  return { title: t('title'), robots: { index: false, follow: false } };
}

/**
 * Confirmar la cuenta con el código del correo (US1, escenario 4; research D-11). La pantalla de
 * Cognito no muestra dónde escribir el código si se pierde tras «Registrarse», y no permite volver.
 * Es pública y estática: el formulario llama a una Server Action.
 */
export default async function ConfirmAccountPage({ params }: Props) {
  const locale = resolveLocale((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations('account.confirm');

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 md:py-16">
      <h1 className="font-display text-4xl font-bold tracking-tight md:text-5xl">{t('title')}</h1>
      <p className="mt-4 text-lg text-muted">{t('intro')}</p>
      <div className="mt-8">
        <ConfirmAccountForm action={confirmarCuenta} signInHref={signInHref(locale, null)} />
      </div>
    </div>
  );
}
