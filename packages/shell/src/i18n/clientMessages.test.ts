// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { messages } from '@viajacol/i18n';
import { describe, expect, it } from 'vitest';
import { PAGE_ONLY_MESSAGES, layoutClientMessages, omitMessages } from './clientMessages';

describe('omitMessages', () => {
  it('quita solo los subárboles pedidos y no muta la entrada', () => {
    const input = { a: { b: 'x', c: { d: 'y' } }, e: 'z' };
    expect(omitMessages(input, ['a.c', 'e', 'no.existe'])).toEqual({ a: { b: 'x' } });
    expect(input).toEqual({ a: { b: 'x', c: { d: 'y' } }, e: 'z' });
  });

  it('no entra en un texto', () => {
    expect(omitMessages({ a: 'x' }, ['a.b'])).toEqual({ a: 'x' });
  });
});

describe('layoutClientMessages', () => {
  it('manda lo de todas las páginas y deja fuera lo propio de pocas', () => {
    const client = layoutClientMessages(messages.es);
    expect(client.nav).toEqual(messages.es.nav);
    expect(client.trip?.add).toEqual(messages.es.trip.add);
    expect(client.trip?.errors).toEqual(messages.es.trip.errors);
    expect(client.account?.signInError).toEqual(messages.es.account.signInError);
    expect(client.howBuilt).toBeUndefined();
    expect(client.trip?.editor).toBeUndefined();
    expect(client.account?.page).toBeUndefined();
    // Menos de un tercio del catálogo viaja en cada página.
    expect(JSON.stringify(client).length).toBeLessThan(JSON.stringify(messages.es).length / 3);
  });

  it('cada ruta omitida existe en los dos idiomas', () => {
    for (const locale of ['es', 'en'] as const) {
      for (const route of PAGE_ONLY_MESSAGES) {
        const value = route
          .split('.')
          .reduce<unknown>(
            (node, key) => (node as Record<string, unknown>)?.[key],
            messages[locale],
          );
        expect(value, `${locale}: ${route}`).toBeDefined();
      }
    }
  });
});

/*
 * Guardia: un componente que use estos mensajes tiene que vivir en una página con `FullMessagesLayout`
 * (o en la portada, que envuelve su contenido). Si esta prueba falla, envuelve esa página o saca la ruta
 * de PAGE_ONLY_MESSAGES.
 */
const SRC = fileURLToPath(new URL('..', import.meta.url));
const FULL_MESSAGE_FILES = [
  'app/[locale]/not-found.tsx', // componente de servidor: lee la configuración del servidor
  'components/how-built/', // «Cómo está hecho»
  'features/web-vitals/view/LiveVitals.tsx',
  'features/route-modes/',
  'features/recommender/', // recomendador
  'features/personal-home/', // portada
  'features/account/view/ConfirmAccountForm.tsx', // cuenta
  'features/account/view/DeleteAccountForm.tsx',
  'features/account/view/ProfileForm.tsx',
  'features/trip-draft/', // mi viaje
  'features/trip-editor/',
  'features/trip-list/',
];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.tsx?$/.test(entry.name) && !/\.(test|d)\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

const covers = (route: string, key: string) => key === route || key.startsWith(`${route}.`);

/** Rutas de PAGE_ONLY_MESSAGES que usa un archivo, por espacio o por clave bajo un espacio padre. */
function pageOnlyUses(code: string): string[] {
  const uses: string[] = [];
  const hooks = code.matchAll(/(\w+)\s*=\s*useTranslations\(\s*['"]([\w.]+)['"]\s*\)/g);
  for (const [, variable = '', namespace = ''] of hooks) {
    if (PAGE_ONLY_MESSAGES.some((route) => covers(route, namespace))) {
      uses.push(namespace);
      continue;
    }
    const nested = PAGE_ONLY_MESSAGES.filter((route) => route.startsWith(`${namespace}.`));
    if (nested.length === 0) continue;
    const calls = new RegExp(
      `\\b${variable}(?:\\.(?:rich|raw|markup|has))?\\(\\s*['"\`]([\\w.]+)`,
      'g',
    );
    for (const [, key = ''] of code.matchAll(calls)) {
      const full = `${namespace}.${key}`;
      if (nested.some((route) => covers(route, full))) uses.push(full);
    }
  }
  return uses;
}

describe('mensajes propios de pocas páginas', () => {
  it('solo los usan componentes de páginas con el catálogo completo', () => {
    const offenders = sourceFiles(SRC).flatMap((file) => {
      const relative = path.relative(SRC, file).replaceAll('\\', '/');
      if (FULL_MESSAGE_FILES.some((allowed) => relative.startsWith(allowed))) return [];
      return pageOnlyUses(readFileSync(file, 'utf8')).map((use) => `${relative}: ${use}`);
    });
    expect(offenders).toEqual([]);
  });

  it('la guardia detecta un uso directo y uno bajo un espacio padre', () => {
    expect(pageOnlyUses("const t = useTranslations('howBuilt.vitals');")).toEqual([
      'howBuilt.vitals',
    ]);
    expect(
      pageOnlyUses("const t = useTranslations('trip'); t('form.name'); t('add.title');"),
    ).toEqual(['trip.form.name']);
  });
});
