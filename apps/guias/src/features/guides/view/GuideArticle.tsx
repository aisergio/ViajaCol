import { CatalogPhoto } from '@viajacol/catalog/components/catalog/CatalogPhoto';
import { PhotoCredit } from '@viajacol/catalog/components/catalog/PhotoCredit';
import { Link } from '@viajacol/shell/i18n/navigation';
import { getTranslations } from 'next-intl/server';
import type { ResolvedGuide } from '../model/guides';
import { GuideHighlights } from './GuideHighlights';

type Section = { id: string; title: string; paragraphs: readonly string[] };

function TextSection({ section }: { section: Section }) {
  return (
    <section aria-labelledby={section.id} className="mt-10">
      <h2 id={section.id} className="font-display text-2xl font-bold">
        {section.title}
      </h2>
      {section.paragraphs.map((paragraph, index) => (
        <p key={`${section.id}-${index}`} className="mt-4 text-lg leading-relaxed">
          {paragraph}
        </p>
      ))}
    </section>
  );
}

/**
 * Guía de una región (spec 015, US1): las cuatro secciones propias de la zona y lo mejor de la región. El
 * perfil de la región es de la zona web: el enlace carga el documento completo (FR-005).
 *
 * El encabezado es solo texto y la foto de la región va como figura después de «La región», montada al
 * acercarse (`CatalogPhoto` sin prioridad). Así el LCP es el texto en cualquier ancho: arriba, en el
 * celular, la foto de 960 px competía con el JavaScript por la red lenta y el LCP llegaba a 3,5 s
 * (Lighthouse CI del PR #45).
 */
export async function GuideArticle({ guide }: { guide: ResolvedGuide }) {
  const t = await getTranslations('guides.guide');
  const [intro, ...rest]: Section[] = [
    { id: 'la-region', title: t('sections.intro'), paragraphs: guide.text.intro },
    { id: 'cuando-ir', title: t('sections.whenToGo'), paragraphs: guide.text.whenToGo },
    { id: 'como-llegar', title: t('sections.gettingThere'), paragraphs: guide.text.gettingThere },
  ];

  return (
    <article aria-labelledby="titulo-guia">
      <nav aria-label={t('back')} className="mx-auto max-w-3xl px-4 pt-4">
        <Link
          href="/guias"
          transitionTypes={['nav-back']}
          className="inline-flex min-h-11 items-center text-sm font-semibold text-link underline-offset-4 hover:underline"
        >
          ← {t('back')}
        </Link>
      </nav>

      <header className="mx-auto max-w-3xl px-4 pt-8">
        <p className="text-sm font-semibold tracking-wide text-link uppercase">{t('eyebrow')}</p>
        <h1
          id="titulo-guia"
          className="mt-2 font-display text-4xl font-bold tracking-tight md:text-6xl"
        >
          {guide.name}
        </h1>
        <p className="mt-4 text-xl text-muted">{guide.summary}</p>
        <p className="mt-4 text-sm">
          <span className="font-semibold">{t('departments')}:</span> {guide.departments.join(', ')}
        </p>
        <p className="mt-2">
          <Link
            href={`/regiones/${guide.region}`}
            className="inline-flex min-h-11 items-center font-semibold text-link underline underline-offset-4"
          >
            {t('profile', { region: guide.name })}
          </Link>
        </p>
      </header>

      <div className="mx-auto max-w-3xl px-4">
        {intro ? <TextSection section={intro} /> : null}

        <figure className="mt-10">
          <div className="aspect-video overflow-hidden rounded-xl bg-line">
            <CatalogPhoto
              photo={guide.photo}
              sizes="(min-width: 768px) 736px, 100vw"
              fallbackLabel={guide.name}
            />
          </div>
          {guide.photo ? (
            <figcaption className="mt-2">
              <PhotoCredit credit={guide.photo.credit} name={guide.name} />
            </figcaption>
          ) : null}
        </figure>

        {rest.map((section) => (
          <TextSection key={section.id} section={section} />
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
