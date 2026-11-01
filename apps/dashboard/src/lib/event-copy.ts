import { parseDateTime } from '@internationalized/date';

import { instantToWallClock, wallClockToInstant } from './event-times';

/** "Riverside Festival 2027" becomes 2028, since most copies are next year's edition. */
export function suggestCopyName(name: string): string {
  const year = /\b(20\d{2})\b/.exec(name)?.[1];

  return year ? name.replace(year, String(Number(year) + 1)) : `${name} (copy)`;
}

/** The same date in the next year that's still ahead, in the event's own timezone. */
export function suggestCopyStart(startsAt: string, timezone: string): string {
  const now = Date.now();

  let wallClock = parseDateTime(instantToWallClock(startsAt, timezone));

  do {
    wallClock = wallClock.add({ years: 1 });
  } while (Date.parse(wallClockToInstant(wallClock.toString(), timezone)) <= now);

  return wallClock.toString();
}
