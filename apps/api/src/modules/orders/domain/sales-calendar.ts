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

/**
 * What a timezone's clocks are ahead of UTC at one instant, in milliseconds.
 *
 * `longOffset` is the only part of `Intl` that states it outright -- "GMT+01:00", "GMT-05:00",
 * "GMT+05:45" for the zones that are not a whole hour out, and "GMT+00:00" for one sitting on
 * UTC. Nothing in the spec pins that spelling, though, so a name this cannot read means UTC
 * rather than `NaN`: a date filter that is an hour out beats one that returns nothing at all.
 */
function offsetMs(at: Date, timeZone: string): number {
  const name = new Intl.DateTimeFormat('en-GB', { timeZone, timeZoneName: 'longOffset' })
    .formatToParts(at)
    .find(({ type }) => type === 'timeZoneName')?.value;
  const [, sign, hours, minutes] = /GMT([+-])(\d{2}):(\d{2})/.exec(name ?? '') ?? [];

  if (sign === undefined || hours === undefined || minutes === undefined) {
    return 0;
  }

  return (sign === '-' ? -1 : 1) * (Number(hours) * 60 + Number(minutes)) * 60_000;
}

/**
 * The instant a calendar day begins in a timezone.
 *
 * The offset depends on the instant and the instant depends on the offset, so this corrects
 * twice: the first lands somewhere inside the day being asked for, and the second uses that
 * day's own offset -- which is what makes the two days a year when the clocks change come out
 * right, rather than an hour into the day before or after.
 */
export function startOfDay(date: string, timeZone: string): Date {
  const asUtc = Date.parse(`${date}T00:00:00.000Z`);
  let at = asUtc;

  for (let pass = 0; pass < 2; pass += 1) {
    at = asUtc - offsetMs(new Date(at), timeZone);
  }

  return new Date(at);
}

/**
 * What `paidAt` has to be between for a range of calendar days, or nothing when both ends are
 * open. Either end can be left out, and `to` includes the whole of its own day -- an organiser
 * reconciling "the 3rd to the 7th" means up to the end of the 7th, so the far end is the start
 * of the next day and the comparison is `lt`, which no clock change can leave a gap in.
 */
export function dayRange(
  from: string | undefined,
  to: string | undefined,
  timeZone: string,
): { gte?: Date; lt?: Date } | undefined {
  if (!from && !to) {
    return undefined;
  }

  return {
    ...(from && { gte: startOfDay(from, timeZone) }),
    ...(to && { lt: startOfDay(addDays(to, 1), timeZone) }),
  };
}
