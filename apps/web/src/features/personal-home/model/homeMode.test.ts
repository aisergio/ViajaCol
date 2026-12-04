import { describe, expect, it } from 'vitest';
import { DRAFT_STORAGE_KEY } from '@viajacol/catalog/features/trip-draft/model/draftStore';
import { DRAFT_KEY, draftKinds, draftHasItems, readHomeMode } from './homeMode';

const storage = (value: string | null) => ({
  getItem: (key: string) => (key === DRAFT_KEY ? value : null),
});
const draft = (items: unknown[]) =>
  JSON.stringify({ state: { migrationId: 'x', items }, version: 0 });

describe('modo de la portada (spec 010, research D-02)', () => {
  it('usa la misma llave que el store del borrador', () => {
    expect(DRAFT_KEY).toBe(DRAFT_STORAGE_KEY);
  });

  it('con cookie indicadora es session, aunque haya borrador', () => {
    expect(readHomeMode('a=1; viajacol.con_sesion=1', storage(draft([{ kind: 'sitio' }])))).toBe(
      'session',
    );
  });

  it('sin cookie y con borrador con elementos es draft', () => {
    expect(readHomeMode('', storage(draft([{ kind: 'sitio', slug: 'x', title: 'X' }])))).toBe(
      'draft',
    );
  });

  it('sin cookie ni elementos es none', () => {
    expect(readHomeMode('', storage(draft([])))).toBe('none');
    expect(readHomeMode('', storage(null))).toBe('none');
    expect(readHomeMode('', null)).toBe('none');
  });

  it('un borrador dañado o un localStorage bloqueado no rompen la portada', () => {
    expect(draftHasItems('{no es json')).toBe(false);
    expect(draftHasItems(JSON.stringify({ state: { items: 'x' } }))).toBe(false);
    const blocked = {
      getItem: () => {
        throw new Error('SecurityError');
      },
    };
    expect(readHomeMode('', blocked)).toBe('none');
  });

  it('cuenta los elementos del borrador por categoría', () => {
    const items = [
      { kind: 'sitio', slug: 'a', title: 'A' },
      { kind: 'sitio', slug: 'b', title: 'B' },
      { kind: 'plato', slug: 'c', title: 'C' },
    ] as const;
    expect(draftKinds(items)).toEqual({ sitio: 2, fiesta: 0, plato: 1, experiencia: 0, nota: 0 });
  });
});
