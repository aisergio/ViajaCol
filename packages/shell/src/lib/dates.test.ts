import { describe, expect, it } from 'vitest';
import {
  formatDate,
  formatDateRange,
  formatEditionRange,
  formatMonthYear,
  formatTripDay,
  monthName,
  monthsLabel,
} from './dates';

/** Espacios que el ICU de Node usa y Chrome no: con ellos la hidratación falla (React #418). */
const UNUSUAL_SPACES = /[   ]/;

describe('fechas del catálogo', () => {
  it('nombra los meses en cada idioma, con mayúscula inicial', () => {
    expect(monthName(1, 'es')).toBe('Enero');
    expect(monthName(12, 'en')).toBe('December');
  });

  it('abrevia los meses de una fiesta', () => {
    expect(monthsLabel([2, 3], 'es')).toBe('Feb · Mar');
    expect(monthsLabel([9, 10], 'en')).toBe('Sep · Oct');
  });

  it('formatea fechas ISO sin correrse de día', () => {
    expect(formatDate('2026-11-20', 'es')).toBe('20 de noviembre de 2026');
    expect(formatDate('2026-07-01', 'en')).toBe('July 1, 2026');
  });

  it('escribe los rangos de las ediciones sin año y con espacios normales', () => {
    expect(formatEditionRange('2026-12-05', '2026-12-07', 'es')).toBe('5 a 7 de dic');
    expect(formatEditionRange('2027-04-28', '2027-05-01', 'es')).toBe('28 de abr al 1 de may');
    expect(formatEditionRange('2027-02-08', '2027-02-08', 'es')).toBe('8 de feb');
    expect(formatEditionRange('2026-12-05', '2026-12-07', 'en')).toBe('Dec 5 – 7');
    expect(formatEditionRange('2027-04-28', '2027-05-01', 'en')).toBe('Apr 28 – May 1');
  });

  it('ninguna fecha que se hidrata lleva espacios finos ni de no separación', () => {
    const outputs = [
      formatEditionRange('2026-12-25', '2026-12-30', 'en'),
      formatDateRange('2026-12-03', '2026-12-05', 'en'),
      formatDateRange('2026-12-30', '2027-01-02', 'es'),
      formatTripDay('2026-12-03', 'en'),
      formatMonthYear(2026, 12, 'en'),
      formatDate('2026-12-03', 'en'),
    ];
    for (const output of outputs) expect(output).not.toMatch(UNUSUAL_SPACES);
  });
});
