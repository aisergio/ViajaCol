import { beforeEach, describe, expect, it } from 'vitest';
import { NEWS_SEEN_KEY, newsSince, useNewsSeenStore } from './newsSeen';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

describe('novedades desde la última visita (spec 010, US4)', () => {
  beforeEach(() => {
    useNewsSeenStore.setState({ previous: null, ready: false });
  });

  it('newsSince: posteriores a la última visita; ninguna en la primera', () => {
    const dates = ['2026-11-26', '2026-11-25', '2026-11-24'];
    expect(newsSince('2026-11-24', dates)).toEqual(['2026-11-26', '2026-11-25']);
    expect(newsSince(null, dates)).toEqual([]);
  });

  it('la primera visita no marca nada y guarda la noticia más reciente', () => {
    const storage = memoryStorage();
    useNewsSeenStore.getState().visit('2026-11-26', storage);
    expect(useNewsSeenStore.getState()).toMatchObject({ previous: null, ready: true });
    expect(storage.data.get(NEWS_SEEN_KEY)).toBe('2026-11-26');
  });

  it('una visita posterior conserva la anterior en memoria y guarda la nueva', () => {
    const storage = memoryStorage({ [NEWS_SEEN_KEY]: '2026-11-24' });
    useNewsSeenStore.getState().visit('2026-11-26', storage);
    expect(useNewsSeenStore.getState().previous).toBe('2026-11-24');
    expect(storage.data.get(NEWS_SEEN_KEY)).toBe('2026-11-26');
  });

  it('solo se registra una vez por página: la segunda llamada no borra las marcas', () => {
    const storage = memoryStorage({ [NEWS_SEEN_KEY]: '2026-11-24' });
    useNewsSeenStore.getState().visit('2026-11-26', storage);
    useNewsSeenStore.getState().visit('2026-11-26', storage);
    expect(useNewsSeenStore.getState().previous).toBe('2026-11-24');
  });

  it('ignora un valor guardado inválido y no retrocede la fecha guardada', () => {
    const invalid = memoryStorage({ [NEWS_SEEN_KEY]: 'ayer' });
    useNewsSeenStore.getState().visit('2026-11-26', invalid);
    expect(useNewsSeenStore.getState().previous).toBeNull();

    useNewsSeenStore.setState({ previous: null, ready: false });
    const ahead = memoryStorage({ [NEWS_SEEN_KEY]: '2026-12-31' });
    useNewsSeenStore.getState().visit('2026-11-26', ahead);
    expect(ahead.data.get(NEWS_SEEN_KEY)).toBe('2026-12-31');
  });

  it('con localStorage bloqueado no marca nada ni falla', () => {
    const blocked = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('SecurityError');
      },
    };
    expect(() => useNewsSeenStore.getState().visit('2026-11-26', blocked)).not.toThrow();
    expect(useNewsSeenStore.getState()).toMatchObject({ previous: null, ready: true });
  });
});
