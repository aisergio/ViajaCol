import { getTranslations } from 'next-intl/server';
import { withCode } from './withCode';

/** Capas en el orden en que las recorre una petición (spec 011, FR-003). */
const LAYERS = [
  'browser',
  'worker',
  'cloudfront',
  'zones',
  's3',
  'lambda',
  'data',
  'cloudwatch',
] as const;

/**
 * Diagrama de capas: componente del servidor con `<details>`, así que se despliega con teclado y sin
 * JavaScript (research D-07).
 */
export async function ArchitectureDiagram() {
  const t = await getTranslations('howBuilt');

  return (
    <section aria-labelledby="arquitectura">
      <h2 id="arquitectura" className="font-display text-2xl font-bold md:text-3xl">
        {t('architecture.title')}
      </h2>
      <p className="mt-2 max-w-3xl text-muted">{t('architecture.intro')}</p>
      <ol className="mt-6 max-w-3xl space-y-3 border-l-2 border-line pl-4">
        {LAYERS.map((layer, index) => (
          <li key={layer} className="relative">
            <span
              aria-hidden="true"
              className="absolute top-3 -left-[1.6rem] grid size-5 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground"
            >
              {index + 1}
            </span>
            <details className="group rounded-xl border border-line bg-surface">
              <summary className="flex min-h-11 cursor-pointer list-none flex-col justify-center gap-0.5 rounded-xl px-4 py-2 marker:hidden">
                <span className="font-display font-semibold">
                  {t(`layers.${layer}.name`)}
                  <span
                    aria-hidden="true"
                    className="ml-2 inline-block text-muted transition-transform group-open:rotate-90"
                  >
                    ›
                  </span>
                </span>
                <span className="text-sm text-muted">{t(`layers.${layer}.tech`)}</span>
              </summary>
              <div className="space-y-3 px-4 pt-1 pb-4 text-sm">
                <div>
                  <h3 className="font-semibold">{t('architecture.what')}</h3>
                  <p className="mt-1">{withCode(t(`layers.${layer}.what`))}</p>
                </div>
                <div>
                  <h3 className="font-semibold">{t('architecture.devtools')}</h3>
                  <p className="mt-1">{withCode(t(`layers.${layer}.devtools`))}</p>
                </div>
              </div>
            </details>
          </li>
        ))}
      </ol>
    </section>
  );
}
