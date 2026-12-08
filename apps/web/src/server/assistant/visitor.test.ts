import { describe, expect, it } from 'vitest';
import { clientIp, visitorId } from './visitor';

const headers = (values: Record<string, string>) => new Headers(values);
const SECRET = 'x'.repeat(40);
const DAY = new Date('2026-12-07T12:00:00Z');

describe('visitante anónimo', () => {
  it('toma la primera IP de x-forwarded-for y, si no hay, cf-connecting-ip', () => {
    expect(clientIp(headers({ 'x-forwarded-for': '203.0.113.7, 10.0.0.1' }))).toBe('203.0.113.7');
    expect(clientIp(headers({ 'cf-connecting-ip': '198.51.100.2' }))).toBe('198.51.100.2');
    expect(clientIp(headers({}))).toBe('desconocida');
  });

  it('es estable en el día, distinto entre IP y distinto al día siguiente', () => {
    const a = headers({ 'x-forwarded-for': '203.0.113.7' });
    const b = headers({ 'x-forwarded-for': '203.0.113.8' });
    expect(visitorId(a, SECRET, DAY)).toBe(visitorId(a, SECRET, new Date('2026-12-07T23:00:00Z')));
    expect(visitorId(a, SECRET, DAY)).not.toBe(visitorId(b, SECRET, DAY));
    expect(visitorId(a, SECRET, DAY)).not.toBe(
      visitorId(a, SECRET, new Date('2026-12-08T01:00:00Z')),
    );
  });

  it('no contiene la IP', () => {
    const id = visitorId(headers({ 'x-forwarded-for': '203.0.113.7' }), SECRET, DAY);
    expect(id).toMatch(/^[0-9a-f]{32}$/);
    expect(id).not.toContain('203');
  });
});
