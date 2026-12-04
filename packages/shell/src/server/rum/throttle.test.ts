// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createTokenBucket } from './throttle';

describe('createTokenBucket', () => {
  it('acepta hasta la capacidad y luego rechaza', () => {
    const now = 0;
    const bucket = createTokenBucket(3, 3 / 60_000, () => now);
    expect(bucket.take(2)).toBe(true);
    expect(bucket.take(1)).toBe(true);
    expect(bucket.take(1)).toBe(false);
  });

  it('recupera fichas con el tiempo, sin pasar de la capacidad', () => {
    let now = 0;
    const bucket = createTokenBucket(30, 30 / 60_000, () => now);
    expect(bucket.take(30)).toBe(true);
    expect(bucket.take(1)).toBe(false);
    now = 2_000; // 2 s → 1 ficha
    expect(bucket.take(1)).toBe(true);
    expect(bucket.take(1)).toBe(false);
    now = 10 * 60_000;
    expect(bucket.take(30)).toBe(true);
    expect(bucket.take(1)).toBe(false);
  });

  it('una petición que pide más fichas de las que hay no consume ninguna', () => {
    const now = 0;
    const bucket = createTokenBucket(5, 5 / 60_000, () => now);
    expect(bucket.take(4)).toBe(true);
    expect(bucket.take(2)).toBe(false);
    expect(bucket.take(1)).toBe(true);
  });
});
