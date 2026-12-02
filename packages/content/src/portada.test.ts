import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { getHomePhoto, media } from './index';
import { LOCALES } from './schema';

const PUBLIC = fileURLToPath(new URL('../../../apps/web/public', import.meta.url));
/** Presupuesto de peso por variante, el mismo de las fotos del catálogo (ADR 0006). */
const BUDGET_KB = { 480: 50, 960: 140, 1600: 350 } as const;

describe('Foto de la portada', () => {
  it.each(LOCALES)(
    '%s: tiene texto alternativo, lugar y un crédito sin fuente externa',
    (locale) => {
      const { photo, place } = getHomePhoto(locale);
      expect(photo.alt.length).toBeGreaterThan(40);
      expect(place).toContain('Sombrero Vueltiao');
      expect(photo.credit.author).not.toBe('');
      expect(photo.credit.license).not.toBe('');
      expect(photo.credit.page).toBe('');
      expect(photo.blur).toMatch(/^data:image\/webp;base64,/);
    },
  );

  it('sus tres variantes existen y caben en su presupuesto de peso', () => {
    const { photo } = getHomePhoto('es');
    expect(photo.width).toBe(1600);
    for (const [width, kb] of Object.entries(BUDGET_KB)) {
      const file = join(PUBLIC, `${photo.src}-${width}.webp`);
      expect(existsSync(file), file).toBe(true);
      expect(statSync(file).size / 1024, file).toBeLessThanOrEqual(kb);
    }
  });

  it('no entra en el manifiesto del catálogo, que solo tiene fotos con ficha', () => {
    expect(Object.keys(media).filter((key) => key.startsWith('portada/'))).toEqual([]);
  });
});
