import { describe, expect, it } from 'vitest';
import { checkLimits, type CounterStore, limitKeys } from './limits';

function memoryStore(): CounterStore & {
  counts: Map<string, number>;
  expires: Map<string, number>;
} {
  const counts = new Map<string, number>();
  const expires = new Map<string, number>();
  return {
    counts,
    expires,
    async increment(key, max, expiresAt) {
      const current = counts.get(key) ?? 0;
      if (current >= max) return false;
      counts.set(key, current + 1);
      expires.set(key, expiresAt);
      return true;
    },
  };
}

const LIMITS = { perMinute: 2, perDay: 3, sitePerDay: 4 };
const at = (iso: string) => new Date(iso);

describe('limitKeys', () => {
  it('arma las claves del minuto, del día y del sitio en UTC, con su vencimiento', () => {
    const keys = limitKeys('abc', at('2026-12-07T23:59:30Z'));
    expect(keys.minute.key).toBe('v#abc#m#202612072359');
    expect(keys.day.key).toBe('v#abc#d#20261207');
    expect(keys.site.key).toBe('site#d#20261207');
    expect(keys.minute.expiresAt).toBe(Date.parse('2026-12-08T00:00:00Z') / 1000 + 120);
    expect(keys.day.expiresAt).toBe(Date.parse('2026-12-08T00:00:00Z') / 1000 + 2 * 86400);
    expect(keys.minute.retryAfter).toBe(30);
    expect(keys.day.retryAfter).toBe(30);
  });
});

describe('checkLimits', () => {
  it('deja pasar hasta el límite por minuto y luego avisa con los segundos que faltan', async () => {
    const store = memoryStore();
    const now = at('2026-12-07T15:00:10Z');
    expect(await checkLimits(store, 'v1', LIMITS, now)).toEqual({ ok: true });
    expect(await checkLimits(store, 'v1', LIMITS, now)).toEqual({ ok: true });
    expect(await checkLimits(store, 'v1', LIMITS, now)).toEqual({
      ok: false,
      scope: 'minuto',
      retryAfter: 50,
    });
  });

  it('aplica el límite del día aunque cambie el minuto', async () => {
    const store = memoryStore();
    await checkLimits(store, 'v1', LIMITS, at('2026-12-07T15:00:00Z'));
    await checkLimits(store, 'v1', LIMITS, at('2026-12-07T15:01:00Z'));
    await checkLimits(store, 'v1', LIMITS, at('2026-12-07T15:02:00Z'));
    const result = await checkLimits(store, 'v1', LIMITS, at('2026-12-07T15:03:00Z'));
    expect(result).toEqual({ ok: false, scope: 'dia', retryAfter: 9 * 3600 - 180 });
  });

  it('aplica el tope del sitio a todos los visitantes', async () => {
    const store = memoryStore();
    const now = at('2026-12-07T20:00:00Z');
    for (const visitor of ['a', 'b', 'c', 'd']) {
      expect((await checkLimits(store, visitor, LIMITS, now)).ok).toBe(true);
    }
    expect(await checkLimits(store, 'e', LIMITS, now)).toEqual({
      ok: false,
      scope: 'sitio',
      retryAfter: 4 * 3600,
    });
  });

  it('un visitante no gasta el límite de otro', async () => {
    const store = memoryStore();
    const now = at('2026-12-07T10:00:00Z');
    await checkLimits(store, 'a', LIMITS, now);
    await checkLimits(store, 'a', LIMITS, now);
    expect((await checkLimits(store, 'b', LIMITS, now)).ok).toBe(true);
  });
});
