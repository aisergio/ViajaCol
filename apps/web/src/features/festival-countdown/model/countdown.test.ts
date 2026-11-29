import { describe, expect, it } from 'vitest';
import { countdown } from './countdown';

const carnival = { start: '2027-02-06', end: '2027-02-09' };
/** Hora de Colombia (UTC−5) a milisegundos. */
const at = (local: string) => Date.parse(`${local}-05:00`);

describe('countdown', () => {
  it('con 24 horas o más, cuenta días hasta la medianoche de inicio', () => {
    expect(countdown(at('2027-02-01T10:00:00'), carnival)).toEqual({ kind: 'days', count: 5 });
    expect(countdown(at('2027-02-04T23:00:00'), carnival)).toEqual({ kind: 'days', count: 2 });
    expect(countdown(at('2027-02-05T00:00:00'), carnival)).toEqual({ kind: 'days', count: 1 });
  });

  it('con menos de 24 horas, cuenta horas, redondeando hacia arriba', () => {
    expect(countdown(at('2027-02-05T12:00:00'), carnival)).toEqual({ kind: 'hours', count: 12 });
    expect(countdown(at('2027-02-05T22:30:00'), carnival)).toEqual({ kind: 'hours', count: 2 });
    expect(countdown(at('2027-02-05T23:59:30'), carnival)).toEqual({ kind: 'hours', count: 1 });
  });

  it('desde la medianoche del primer día está en curso, hasta el final del último', () => {
    expect(countdown(at('2027-02-06T00:00:00'), carnival)).toEqual({
      kind: 'ongoing',
      end: '2027-02-09',
    });
    expect(countdown(at('2027-02-09T23:59:00'), carnival)).toEqual({
      kind: 'ongoing',
      end: '2027-02-09',
    });
    expect(countdown(at('2027-02-10T00:00:00'), carnival)).toEqual({ kind: 'past' });
  });

  it('la hora del visitante no importa: cuenta en hora de Colombia', () => {
    // 2027-02-06T03:00Z es el 5 de febrero a las 22:00 en Colombia.
    expect(countdown(Date.parse('2027-02-06T03:00:00Z'), carnival)).toEqual({
      kind: 'hours',
      count: 2,
    });
  });
});
