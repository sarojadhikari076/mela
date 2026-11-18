import NepaliDate from 'nepali-date-converter';

/** A day in Bikram Sambat, as numbers: month 1 is Baisakh and 12 is Chaitra. */
export type BikramSambatDay = { year: number; month: number; day: number };

const AD_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

const twoDigits = (value: number) => String(value).padStart(2, '0');

/**
 * The AD day a Bikram Sambat day falls on, as `YYYY-MM-DD`: a calendar day, with no time or zone,
 * which is how a saait date or a booking's date is kept. Null for a day its month doesn't have and
 * for a year beyond the library's table (BS 2000 to 2090). The library alone rolls a day past the
 * month's end into the next month, so the day is read back and compared.
 */
export function adDayOf({ year, month, day }: BikramSambatDay): string | null {
  let date: NepaliDate;

  try {
    date = new NepaliDate(year, month - 1, day);
  } catch {
    // It throws for a year outside its table, and that is the only thing it throws for.
    return null;
  }

  const read = date.getBS();

  if (read.year !== year || read.month !== month - 1 || read.date !== day) {
    return null;
  }

  const ad = date.getAD();

  return `${String(ad.year)}-${twoDigits(ad.month + 1)}-${twoDigits(ad.date)}`;
}

/**
 * The Bikram Sambat day of an AD day written `YYYY-MM-DD`. Null for anything else, and for a day
 * beyond the table. The library reads the machine's local fields, so it is handed local midnight.
 */
export function bikramSambatOfDate(adDay: string): BikramSambatDay | null {
  const match = AD_DAY.exec(adDay);

  if (!match) {
    return null;
  }

  const [year, month, day] = match.slice(1).map(Number) as [number, number, number];
  const local = new Date(year, month - 1, day);

  if (local.getMonth() !== month - 1 || local.getDate() !== day) {
    return null;
  }

  try {
    const read = new NepaliDate(local).getBS();

    return { year: read.year, month: read.month + 1, day: read.date };
  } catch {
    return null;
  }
}

/** The years the library's table covers, and the last month of its last year. */
const FIRST_YEAR = 2000;
const LAST_YEAR = 2090;
const LAST_MONTH_OF_LAST_YEAR = 11;

const DAY_IN_MS = 86_400_000;

/** Whole days from one `YYYY-MM-DD` to another, counted in UTC so no clock change moves them. */
function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_IN_MS);
}

/** The `YYYY-MM-DD` that many days after another. */
export function addDays(adDay: string, days: number): string {
  return new Date(Date.parse(`${adDay}T00:00:00Z`) + days * DAY_IN_MS).toISOString().slice(0, 10);
}

/** Whether a BS year and month are ones the table holds, so a calendar can stop its arrows there. */
export function isBikramSambatMonthKnown(year: number, month: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return false;
  }

  return year >= FIRST_YEAR && (year < LAST_YEAR || month <= LAST_MONTH_OF_LAST_YEAR);
}

/**
 * The AD day of every day of a BS month, first to last, as `YYYY-MM-DD`, for a venue's calendar
 * (doc 22, P1d). A BS month has 29 to 32 days and the count changes from year to year, so it is
 * measured to the next month's first day rather than looked up. Throws for a month outside the
 * table, since a calendar can't guess one.
 */
export function bikramSambatMonthDays(year: number, month: number): string[] {
  const first = isBikramSambatMonthKnown(year, month) ? adDayOf({ year, month, day: 1 }) : null;
  const next =
    month === 12
      ? adDayOf({ year: year + 1, month: 1, day: 1 })
      : adDayOf({ year, month: month + 1, day: 1 });

  if (first === null || next === null) {
    throw new RangeError(`BS ${String(year)}-${String(month)} is outside the calendar's table`);
  }

  return Array.from({ length: daysBetween(first, next) }, (_, index) => addDays(first, index));
}

const nepalDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kathmandu',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The calendar day it is in Nepal at that moment, as `YYYY-MM-DD`. */
export function dateInNepal(value: Date): string {
  return nepalDay.format(value);
}

const nepalHour = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kathmandu',
  hour: 'numeric',
  hourCycle: 'h23',
});

/** The hour of the day it is in Nepal at that moment, from 0 to 23. */
export function hourInNepal(value: Date): number {
  return Number(nepalHour.format(value));
}
