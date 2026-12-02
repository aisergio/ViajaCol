import type { Messages } from '@viajacol/i18n';

/**
 * Mensajes que el layout del idioma NO manda al cliente.
 *
 * `NextIntlClientProvider` serializa sus mensajes en el payload RSC de cada página. En las ~330 páginas
 * pre-renderizadas eso es una copia en el HTML y otras tres en los archivos `.rsc`, y todas viajan en el
 * paquete de Lambda, que tiene un límite de 250 MB descomprimido. Por eso el layout solo manda lo que
 * usan los componentes de cliente de todas las páginas (cabecera, búsqueda, fichas, «Agregar a mi
 * viaje»). Estas rutas, propias de pocas páginas o solo del servidor, se quedan fuera; las páginas que
 * las usan llevan `FullMessagesLayout`, cuyo proveedor hereda el catálogo completo. La prueba de este
 * módulo avisa si un componente de otra parte empieza a usarlas.
 */
export const PAGE_ONLY_MESSAGES = [
  // «Cómo está hecho», recomendador y portada.
  'howBuilt',
  'recommender',
  'home',
  // Cuenta y Mi viaje.
  'account.confirm',
  'account.page',
  'trip.form',
  'trip.draft',
  'trip.editor',
  'trip.budget',
  'trip.share',
  'trip.remove',
  'trip.context',
  'trip.shared',
  'trip.ics',
  // Solo se traducen en el servidor.
  'sections',
  'footer',
  'credits',
  'meta',
  'notFound',
] as const;

type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };
type Tree = { [key: string]: unknown };

/** Copia de `messages` sin las rutas dadas (`'trip.form'` quita solo ese subárbol); no muta la entrada. */
export function omitMessages<T extends Tree>(
  messages: T,
  paths: readonly string[],
): DeepPartial<T> {
  const result: Tree = { ...messages };
  for (const path of paths) {
    const keys = path.split('.');
    const last = keys.pop() as string;
    let node: Tree | undefined = result;
    for (const key of keys) {
      const child: unknown = node[key];
      if (typeof child !== 'object' || child === null) {
        node = undefined;
        break;
      }
      const copy: Tree = { ...child };
      node[key] = copy;
      node = copy;
    }
    if (node) delete node[last];
  }
  return result as DeepPartial<T>;
}

/** Lo que el layout del idioma manda al cliente en todas las páginas. */
export function layoutClientMessages(messages: Messages): DeepPartial<Messages> {
  return omitMessages(messages, PAGE_ONLY_MESSAGES);
}
