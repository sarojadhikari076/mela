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
