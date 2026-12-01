import { Fragment, type ReactNode } from 'react';

/**
 * Los textos de «Cómo está hecho» marcan cabeceras, rutas y comandos entre comillas invertidas: aquí se
 * vuelven `<code>`. Sirve en componentes del servidor y del cliente (no usa hooks).
 */
export function withCode(text: string): ReactNode[] {
  return text.split('`').map((part, index) =>
    index % 2 === 1 ? (
      <code
        key={index}
        className="rounded bg-line/60 px-1 py-0.5 font-mono text-[0.9em] break-words"
      >
        {part}
      </code>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    ),
  );
}
