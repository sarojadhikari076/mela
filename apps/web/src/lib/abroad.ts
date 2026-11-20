/** Nepal's clock runs 5 hours 45 minutes ahead of UTC, all year. */
const NEPAL_OFFSET_MINUTES = 345;
const MINUTE_MS = 60_000;

/**
 * The moment a function starts, from its day and its start in minutes after midnight in Nepal, so
 * a relative abroad can be told the time in their own clock (decision 964).
 */
export function startInstant(date: string, startMinute: number): Date {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);

  return new Date(
    Date.UTC(year, month - 1, day) + (startMinute - NEPAL_OFFSET_MINUTES) * MINUTE_MS,
  );
}

/** A time of day in a zone, in the page's language. */
export function clockIn(instant: Date, locale: string, timeZone?: string): string {
  return new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    minute: '2-digit',
    weekday: 'short',
    ...(timeZone && { timeZone }),
  }).format(instant);
}

/** The page from abroad's link, as the host shares it: the Nepali page by default (decision 964). */
export function abroadLink(origin: string, key: string, locale = 'ne'): string {
  return `${origin}/${locale}/a/${key}`;
}
