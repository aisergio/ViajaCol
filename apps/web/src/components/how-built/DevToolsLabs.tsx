import { getTranslations } from 'next-intl/server';
import { withCode } from './withCode';

const LABS = ['ssr', 'modes', 'cache', 'rsc', 'vitals', 'state'] as const;

/** Seis laboratorios de Chrome DevTools (spec 011, FR-012): contenido del servidor, sin JavaScript. */
export async function DevToolsLabs() {
  const t = await getTranslations('howBuilt.labs');

  return (
    // Fuera de la pantalla, el navegador no calcula su diseño hasta que se acerca (menos trabajo al cargar).
    <section
      aria-labelledby="laboratorios"
      className="[contain-intrinsic-size:auto_36rem] [content-visibility:auto]"
    >
      <h2 id="laboratorios" className="font-display text-2xl font-bold md:text-3xl">
        {t('title')}
      </h2>
      <p className="mt-2 max-w-3xl text-muted">{t('intro')}</p>
      <ol className="mt-6 grid gap-3 md:grid-cols-2">
        {LABS.map((lab, index) => (
          <li key={lab}>
            <details className="rounded-xl border border-line bg-surface">
              <summary className="flex min-h-11 cursor-pointer items-center rounded-xl px-4 py-2 font-display font-semibold">
                {index + 1}. {t(`items.${lab}.title`)}
              </summary>
              <div className="space-y-3 px-4 pt-1 pb-4 text-sm">
                <p>
                  <strong>{t('goal')}:</strong> {withCode(t(`items.${lab}.goal`))}
                </p>
                <div>
                  <h3 className="font-semibold">{t('steps')}</h3>
                  <ol className="mt-1 list-decimal space-y-1 pl-5">
                    {(t.raw(`items.${lab}.steps`) as string[]).map((step) => (
                      <li key={step}>{withCode(step)}</li>
                    ))}
                  </ol>
                </div>
                <p>
                  <strong>{t('observe')}:</strong> {withCode(t(`items.${lab}.observe`))}
                </p>
              </div>
            </details>
          </li>
        ))}
      </ol>
    </section>
  );
}
