const DAY_MS = 24 * 60 * 60 * 1_000;

/** A calendar date in a timezone, as YYYY-MM-DD, which also sorts correctly as text. */
export function localDate(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);
}

/** Works on the date alone, so a clock change can't skip or repeat a day. */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00.000Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Every date from first to last, inclusive. Empty when they're the wrong way round. */
export function eachDay(first: string, last: string): string[] {
  const days: string[] = [];

  for (let date = first; date <= last; date = addDays(date, 1)) {
    days.push(date);
  }

  return days;
}
