/**
 * AD dates written in Nepali, by us rather than by `Intl` (decision 440). A browser's `Intl` may
 * carry no Nepali at all, as some Chromium builds don't, and then answers in English: a date the
 * server wrote in Nepali would then be written again in English as the page hydrated, which React
 * treats as a broken page. Only numbers are asked of `Intl` here, which every build has, so the
 * same characters come out wherever this runs. The names are those Node's full ICU gives.
 */
const MONTHS = [
  'जनवरी',
  'फेब्रुअरी',
  'मार्च',
  'अप्रिल',
  'मे',
  'जुन',
  'जुलाई',
  'अगस्ट',
  'सेप्टेम्बर',
  'अक्टोबर',
  'नोभेम्बर',
  'डिसेम्बर',
];

/** Sunday first, as `getUTCDay` counts. */
const WEEKDAYS = ['आइत', 'सोम', 'मङ्गल', 'बुध', 'बिहि', 'शुक्र', 'शनि'];

const DIGITS = '०१२३४५६७८९';

export function inNepaliDigits(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => DIGITS[Number(digit)] ?? digit);
}

/** Digits as a keyboard typed them, in either script, read as the ones a number is parsed from. */
export function inLatinDigits(typed: string): string {
  return typed.replace(/[०-९]/g, (digit) => String(DIGITS.indexOf(digit)));
}

type Parts = { year: number; month: number; day: number; hour: number; minute: number };

/** One per zone, since building one costs far more than using it. */
const formats = new Map<string, Intl.DateTimeFormat>();

/** The wall-clock date and time in `timeZone`, as numbers, which any `Intl` can give. */
function partsIn(value: Date | string, timeZone: string): Parts {
  const format =
    formats.get(timeZone) ??
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      hourCycle: 'h23',
    });

  formats.set(timeZone, format);

  const parts = new Map(
    format.formatToParts(new Date(value)).map(({ type, value: part }) => [type, Number(part)]),
  );

  return {
    year: parts.get('year') ?? 0,
    month: parts.get('month') ?? 0,
    day: parts.get('day') ?? 0,
    hour: parts.get('hour') ?? 0,
    minute: parts.get('minute') ?? 0,
  };
}

/** "२०२७ मार्च २०, शनि", in the order Nepali writes a date. */
export function formatNepaliDay(value: Date | string, timeZone: string): string {
  const { year, month, day } = partsIn(value, timeZone);
  // The weekday of that calendar day, which needs no zone once the day is known.
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();

  return `${inNepaliDigits(year)} ${MONTHS[month - 1] ?? ''} ${inNepaliDigits(day)}, ${WEEKDAYS[weekday] ?? ''}`;
}

/** "२०२७ मार्च २०", a date on its own, as a list or a record says when something happened. */
export function formatNepaliDate(value: Date | string, timeZone: string): string {
  const { year, month, day } = partsIn(value, timeZone);

  return `${inNepaliDigits(year)} ${MONTHS[month - 1] ?? ''} ${inNepaliDigits(day)}`;
}

/** "मार्च २०", for a chart's axis or a short list, where the year goes without saying. */
export function formatNepaliDayMonth(value: Date | string, timeZone: string): string {
  const { month, day } = partsIn(value, timeZone);

  return `${MONTHS[month - 1] ?? ''} ${inNepaliDigits(day)}`;
}

/** A day as a calendar leaf shows it in Nepali: "अप्रिल", "१२", "शनि". */
export function nepaliDateLeaf(
  value: Date | string,
  timeZone: string,
): { month: string; day: string; weekday: string } {
  const { year, month, day } = partsIn(value, timeZone);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();

  return {
    month: MONTHS[month - 1] ?? '',
    day: inNepaliDigits(day),
    weekday: WEEKDAYS[weekday] ?? '',
  };
}

/** "१८:००", on the 24-hour clock, as Nepal writes it. */
export function formatNepaliTime(value: Date | string, timeZone: string): string {
  const { hour, minute } = partsIn(value, timeZone);

  return `${inNepaliDigits(String(hour).padStart(2, '0'))}:${inNepaliDigits(String(minute).padStart(2, '0'))}`;
}
