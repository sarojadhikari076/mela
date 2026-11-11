const DAY_MS = 86_400_000;

/** How far off an event is, for the reminder to say in the buyer's language. */
export type StartsIn = { when: 'today' | 'tomorrow' } | { when: 'on'; date: string };

function calendarDay(value: Date, timeZone: string): number {
  // en-CA writes dates as YYYY-MM-DD, which parses as midnight UTC on that day.
  const day = new Intl.DateTimeFormat('en-CA', { timeZone, dateStyle: 'short' }).format(value);

  return Date.parse(day);
}

/**
 * Today, tomorrow or on a date, by the calendar where the event happens, so 1am tomorrow is still
 * tomorrow however few hours away it is. The email words it in the buyer's language (decision 440).
 */
export function startsIn(
  startsAt: Date,
  now: Date,
  timeZone: string,
  longDate: (value: Date) => string,
): StartsIn {
  const days = Math.round((calendarDay(startsAt, timeZone) - calendarDay(now, timeZone)) / DAY_MS);

  if (days <= 0) {
    return { when: 'today' };
  }

  return days === 1 ? { when: 'tomorrow' } : { when: 'on', date: longDate(startsAt) };
}
