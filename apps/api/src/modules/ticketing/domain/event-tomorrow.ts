/** The hours of the day before, in the event's own time zone, when Mela says it's tomorrow. */
const TOMORROW_PUSH_HOURS = { from: 10, until: 21 } as const;

const DAY_MS = 86_400_000;

type WallClock = { day: string; hour: number };

/** The calendar day and the hour at an instant, on the clocks where the event is. */
function wallClockAt(at: Date, timeZone: string): WallClock {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((entry) => entry.type === type)?.value ?? '';

  return {
    day: `${part('year')}-${part('month')}-${part('day')}`,
    hour: Number(part('hour')),
  };
}

/**
 * Whether now is the time to tell an event's buyers it is tomorrow (decision 1050): the calendar
 * day before it starts, where it happens, from 10:00 until 21:00 there, so nobody is woken by it.
 * A run in those hours that finds it writes the push once; one that misses them all sends none.
 */
export function isTomorrowPushDue(startsAt: Date, timeZone: string, now: Date): boolean {
  const today = wallClockAt(now, timeZone);
  const startDay = wallClockAt(startsAt, timeZone).day;
  const tomorrow = wallClockAt(new Date(now.getTime() + DAY_MS), timeZone).day;

  return (
    tomorrow === startDay &&
    today.hour >= TOMORROW_PUSH_HOURS.from &&
    today.hour < TOMORROW_PUSH_HOURS.until
  );
}
