const DAY_MS = 86_400_000;

function calendarDay(value: Date, timeZone: string): number {
  // en-CA writes dates as YYYY-MM-DD, which parses as midnight UTC on that day.
  const day = new Intl.DateTimeFormat('en-CA', { timeZone, dateStyle: 'short' }).format(value);

  return Date.parse(day);
}

/**
 * "today", "tomorrow" or "on Sun, 4 Jul 2027", by the calendar where the event happens, so 1am
 * tomorrow is still tomorrow however few hours away it is.
 */
export function startsIn(
  startsAt: Date,
  now: Date,
  timeZone: string,
  longDate: (value: Date) => string,
): string {
  const days = Math.round((calendarDay(startsAt, timeZone) - calendarDay(now, timeZone)) / DAY_MS);

  if (days <= 0) {
    return 'today';
  }

  return days === 1 ? 'tomorrow' : `on ${longDate(startsAt)}`;
}
