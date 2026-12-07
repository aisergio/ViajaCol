// @vitest-environment node
import { describe, expect, it } from 'vitest';
import en from '../messages/en.json';
import es from '../messages/es.json';

/** Claves hoja de un objeto de mensajes, con su ruta (`guides.index.title`). */
function keys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, child]) =>
    keys(child, prefix ? `${prefix}.${key}` : key),
  );
}

// Constitución IV: todo texto visible existe en español e inglés; esta prueba falla si falta una clave.
describe('mensajes propios de la zona guías', () => {
  it('tienen las mismas claves en español y en inglés', () => {
    expect(keys(en).sort()).toEqual(keys(es).sort());
  });

  it('no dejan textos vacíos', () => {
    const empty = (messages: object) =>
      keys(messages).filter((path) => {
        const text = path
          .split('.')
          .reduce<unknown>((node, key) => (node as Record<string, unknown>)[key], messages);
        return typeof text !== 'string' || text.trim() === '';
      });
    expect(empty(es)).toEqual([]);
    expect(empty(en)).toEqual([]);
  });
});
