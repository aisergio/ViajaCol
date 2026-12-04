/** Fechas y meses del catálogo, con la zona horaria de Colombia para que servidor y cliente coincidan. */
const TIME_ZONE = 'America/Bogota';

function intlLocale(locale: string): string {
  return locale === 'es' ? 'es-CO' : 'en-US';
}

function capitalize(text: string, locale: string): string {
  return text.charAt(0).toLocaleUpperCase(intlLocale(locale)) + text.slice(1);
}

/**
 * El ICU de Node escribe algunas fechas con espacios finos o sin separación (en inglés, «Dec 5 – 7»
 * lleva U+2009 alrededor del guion), y Chrome con espacios normales. Lo que el servidor dibuja y el
 * navegador hidrata tiene que coincidir letra por letra, así que se dejan espacios normales.
 */
function plainSpaces(text: string): string {
  return text.replace(/[   ]/g, ' ');
}

/** «Enero», «January». */
export function monthName(month: number, locale: string, style: 'long' | 'short' = 'long'): string {
  const name = new Intl.DateTimeFormat(intlLocale(locale), { month: style, timeZone: 'UTC' })
    .format(new Date(Date.UTC(2026, month - 1, 15)))
    .replace('.', '');
  return capitalize(name, locale);
}

/** Meses de una fiesta en corto: «Feb · Mar». */
export function monthsLabel(months: readonly number[], locale: string): string {
  return months.map((month) => monthName(month, locale, 'short')).join(' · ');
}

/** Fecha ISO (`2026-11-20`) en formato largo: «20 de noviembre de 2026». */
export function formatDate(isoDate: string, locale: string): string {
  return plainSpaces(
    new Intl.DateTimeFormat(intlLocale(locale), {
      dateStyle: 'long',
      timeZone: TIME_ZONE,
    }).format(middayInColombia(isoDate)),
  );
}

/** Mediodía en Colombia de una fecha `AAAA-MM-DD`: el mismo día en el servidor y en el navegador. */
function middayInColombia(isoDate: string): Date {
  return new Date(`${isoDate}T12:00:00-05:00`);
}

/** Rango de un viaje: «3 a 5 de dic de 2026», «Dec 3 – 5, 2026». */
export function formatDateRange(startDate: string, endDate: string, locale: string): string {
  return plainSpaces(
    new Intl.DateTimeFormat(intlLocale(locale), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: TIME_ZONE,
    }).formatRange(middayInColombia(startDate), middayInColombia(endDate)),
  );
}

/** Fecha de hoy en Colombia (`AAAA-MM-DD`). */
export function todayInColombia(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(now);
}

/** Rango de una edición sin el año, que ya da el mes del calendario: «6–9 feb», «Feb 6 – 9». */
export function formatEditionRange(startDate: string, endDate: string, locale: string): string {
  const format = new Intl.DateTimeFormat(intlLocale(locale), {
    day: 'numeric',
    month: 'short',
    timeZone: TIME_ZONE,
  });
  if (startDate === endDate) {
    return plainSpaces(format.format(middayInColombia(startDate)).replace('.', ''));
  }
  return plainSpaces(
    format.formatRange(middayInColombia(startDate), middayInColombia(endDate)).replaceAll('.', ''),
  );
}

/** Mes del calendario: «Diciembre de 2026», «December 2026». */
export function formatMonthYear(year: number, month: number, locale: string): string {
  const label = new Intl.DateTimeFormat(intlLocale(locale), {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, 15)));
  return capitalize(plainSpaces(label), locale);
}

/** Día del viaje: «jue, 3 de dic», «Thu, Dec 3». */
export function formatTripDay(isoDate: string, locale: string): string {
  return plainSpaces(
    new Intl.DateTimeFormat(intlLocale(locale), {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: TIME_ZONE,
    }).format(middayInColombia(isoDate)),
  );
}

/** Pesos colombianos sin decimales: «$ 120.000», «COP 120,000». */
export function formatCop(value: number, locale: string): string {
  return new Intl.NumberFormat(intlLocale(locale), {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(value);
}
