import { CatalogPhoto } from '@viajacol/catalog/components/catalog/CatalogPhoto';
import { Link } from '@viajacol/shell/i18n/navigation';
import { getTranslations } from 'next-intl/server';
import type { ResolvedGuide } from '../model/guides';
import { GuideHighlights } from './GuideHighlights';

/**
 * Guía de una región (spec 015, US1): las cuatro secciones propias de la zona y lo mejor de la región. El
 * perfil de la región es de la zona web: el enlace carga el documento completo (FR-005).
 */
export async function GuideArticle({ guide }: { guide: ResolvedGuide }) {
  const t = await getTranslations('guides.guide');
  const sections = [
    { id: 'la-region', title: t('sections.intro'), paragraphs: guide.text.intro },
    { id: 'cuando-ir', title: t('sections.whenToGo'), paragraphs: guide.text.whenToGo },
    { id: 'como-llegar', title: t('sections.gettingThere'), paragraphs: guide.text.gettingThere },
  ];

  return (
    <article aria-labelledby="titulo-guia">
      <nav aria-label={t('back')} className="mx-auto max-w-6xl px-4 pt-4">
        <Link
          href="/guias"
          transitionTypes={['nav-back']}
          className="inline-flex min-h-11 items-center text-sm font-semibold text-link underline-offset-4 hover:underline"
        >
          ← {t('back')}
        </Link>
      </nav>

      <header className="mx-auto grid max-w-6xl gap-8 px-4 py-8 md:grid-cols-2 md:items-center">
        <div>
          <p className="text-sm font-semibold tracking-wide text-link uppercase">{t('eyebrow')}</p>
          <h1
            id="titulo-guia"
            className="mt-2 font-display text-4xl font-bold tracking-tight md:text-5xl"
          >
            {guide.name}
          </h1>
          <p className="mt-4 text-lg text-muted">{guide.summary}</p>
          <p className="mt-4 text-sm">
            <span className="font-semibold">{t('departments')}:</span>{' '}
            {guide.departments.join(', ')}
          </p>
          <p className="mt-2">
            <Link
              href={`/regiones/${guide.region}`}
              className="inline-flex min-h-11 items-center font-semibold text-link underline underline-offset-4"
            >
              {t('profile', { region: guide.name })}
            </Link>
          </p>
        </div>
        <div className="aspect-4/3 overflow-hidden rounded-xl bg-line">
          {/* La foto principal es el LCP de la página: se pide de inmediato. */}
          <CatalogPhoto
            photo={guide.photo}
            sizes="(min-width: 768px) 576px, 100vw"
            priority
            fallbackLabel={guide.name}
            transitionName={`guide-photo-${guide.region}`}
          />
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4">
        {sections.map((section) => (
          <section key={section.id} aria-labelledby={section.id} className="mt-10">
            <h2 id={section.id} className="font-display text-2xl font-bold">
              {section.title}
            </h2>
            {section.paragraphs.map((paragraph, index) => (
              <p key={`${section.id}-${index}`} className="mt-4 text-lg leading-relaxed">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
        <section aria-labelledby="consejos" className="mt-10">
          <h2 id="consejos" className="font-display text-2xl font-bold">
            {t('sections.tips')}
          </h2>
          <ul className="mt-4 list-disc space-y-2 pl-6 text-lg leading-relaxed">
            {guide.text.tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </section>
      </div>

      <GuideHighlights groups={guide.highlights} />
    </article>
  );
}
