import { parseAbsolute, parseDateTime, toCalendarDateTime, toZoned } from '@internationalized/date';

/** `2027-07-02T19:00:00` in Paris becomes the matching UTC instant. */
export function wallClockToInstant(wallClock: string, timezone: string): string {
  return toZoned(parseDateTime(wallClock), timezone).toAbsoluteString();
}

/** The reverse, for filling in the form. */
export function instantToWallClock(instant: string, timezone: string): string {
  return toCalendarDateTime(parseAbsolute(instant, timezone)).toString();
}
