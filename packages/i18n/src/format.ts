import type { Money } from '@mela/pricing';

const DEFAULT_LOCALE = 'en-GB';
/** Where a time with no event of its own is shown, since Mela is UK-first. */
export const HOME_TIME_ZONE = 'Europe/London';

/**
 * Building an `Intl` formatter costs far more than using one, and a table formats the same shape
 * once per row. Each distinct set of options is built once and kept; there are a few dozen at most.
 */
const numberFormats = new Map<string, Intl.NumberFormat>();
const dateFormats = new Map<string, Intl.DateTimeFormat>();

function numberFormat(locale: string, options: Intl.NumberFormatOptions = {}): Intl.NumberFormat {
  const key = `${locale}|${JSON.stringify(options)}`;
  const known = numberFormats.get(key);

  if (known) {
    return known;
  }

  const made = new Intl.NumberFormat(locale, options);

  numberFormats.set(key, made);

  return made;
}

function dateFormat(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale}|${JSON.stringify(options)}`;
  const known = dateFormats.get(key);

  if (known) {
    return known;
  }

  const made = new Intl.DateTimeFormat(locale, options);

  dateFormats.set(key, made);

  return made;
}

/** Minor units as the currency's own major unit: 1250 is 12.5 in pounds and 1250 in yen. */
function inMajorUnits({ amountMinor, currency }: Money, locale: string): number {
  const { maximumFractionDigits = 0 } = numberFormat(locale, {
    style: 'currency',
    currency,
  }).resolvedOptions();

  return amountMinor / 10 ** maximumFractionDigits;
}

type CurrencyStyle = {
  locale: string;
  /** The mark it's written with, named here as Hermes has no `narrowSymbol` (decision 994). */
  symbol: string;
  trailingZeros: 'auto' | 'stripIfInteger';
};

/**
 * How a currency is written when the caller names no locale (decisions 432 and 731). Rupees are
 * grouped in lakh and crore, marked Rs and written whole, as Nepal writes them: Rs 1,20,000, and
 * Rs 1,20,000.50 only when there are paisa. Never NPR 120,000.00.
 */
const CURRENCY_STYLES: ReadonlyMap<string, CurrencyStyle> = new Map([
  ['NPR', { locale: 'en-IN', symbol: 'Rs', trailingZeros: 'stripIfInteger' }],
]);

function styleFor(value: Money, locale: string | undefined): CurrencyStyle | undefined {
  return locale === undefined ? CURRENCY_STYLES.get(value.currency) : undefined;
}

/** How many minor units a currency has: 2 for pounds and rupees, 0 for yen. */
function minorDigits(currency: string, locale: string): number {
  return (
    numberFormat(locale, { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ??
    0
  );
}

/**
 * A currency with its own style, written by hand: Hermes, the apps' engine, ignores both
 * `currencyDisplay: 'narrowSymbol'` and `trailingZeroDisplay`, and wrote NPR 12,345.00 (994).
 */
function formatStyled(value: Money, style: CurrencyStyle): string {
  const digits = minorDigits(value.currency, style.locale);
  const isWhole = value.amountMinor % 10 ** digits === 0;
  const fraction = style.trailingZeros === 'stripIfInteger' && isWhole ? 0 : digits;
  const number = numberFormat(style.locale, {
    minimumFractionDigits: fraction,
    maximumFractionDigits: fraction,
  }).format(Math.abs(value.amountMinor) / 10 ** digits);

  return `${value.amountMinor < 0 ? '-' : ''}${style.symbol}\u00a0${number}`;
}

export function formatMoney(value: Money, locale?: string): string {
  const style = styleFor(value, locale);

  if (style) {
    return formatStyled(value, style);
  }

  const chosen = locale ?? DEFAULT_LOCALE;

  return numberFormat(chosen, { style: 'currency', currency: value.currency }).format(
    inMajorUnits(value, chosen),
  );
}

/**
 * The sign a price in this currency is written with, written the way `formatMoney` writes it: £,
 * A$, Rs. For a field's label, so "Price (Rs)" names the same mark the price under it shows.
 */
export function currencySymbol(currency: string): string {
  return CURRENCY_STYLES.get(currency)?.symbol ?? currencyMark(currency, DEFAULT_LOCALE).trim();
}

/**
 * What a locale writes before an amount in this currency, the space included: "£", "US$",
 * "NPR\u00a0". Read off a formatted zero, as Hermes has no `formatToParts` for numbers (994).
 */
function currencyMark(currency: string, locale: string): string {
  const zero = numberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(0);

  return zero.slice(0, zero.lastIndexOf('0'));
}

/**
 * The short words for big numbers, as CLDR's compact notation writes them in English: the UK's
 * thousand, million, billion and trillion, and India's thousand, lakh and crore, which rupees use.
 * Hermes has no compact notation, so the apps and the web both work it out here (decision 994).
 */
const COMPACT_UNITS: ReadonlyMap<string, readonly (readonly [number, string])[]> = new Map([
  [
    'en-GB',
    [
      [1e12, 'tn'],
      [1e9, 'bn'],
      [1e6, 'm'],
      [1e3, 'k'],
    ],
  ],
  [
    'en-IN',
    [
      [1e12, 'LCr'],
      [1e10, 'KCr'],
      [1e7, 'Cr'],
      [1e5, 'L'],
      [1e3, 'K'],
    ],
  ],
]);

/**
 * Half away from zero, as ICU rounds, where Hermes rounds half to even. Rounded on the number's
 * decimal digits, as ICU does, not its binary ones: 0.145 is 14.4999… in binary, and 15% to ICU.
 */
function roundHalfUp(value: number): number {
  return Math.sign(value) * Math.round(Number(Math.abs(value).toPrecision(15)));
}

function roundToTenths(value: number): number {
  return roundHalfUp(value * 10) / 10;
}

/**
 * A scaled number as compact notation writes it: one decimal at most, and grouped only from five
 * digits, as CLDR's compact patterns do (1000tn, but 12,345tn).
 */
function scaledNumber(value: number, locale: string): string {
  return numberFormat(locale, {
    maximumFractionDigits: 1,
    ...(value >= 1000 && value < 10_000 && { useGrouping: false }),
  }).format(value);
}

/** A positive number as "12.3K": the largest unit it reaches once rounded, as ICU chooses it. */
function compactNumber(
  value: number,
  locale: string,
  units: readonly (readonly [number, string])[],
): string {
  const rounded = roundToTenths(value);
  const index = units.findIndex(([size]) => rounded >= size);
  const unit = units[index];

  if (!unit) {
    return scaledNumber(rounded, locale);
  }

  // 999.95 thousand rounds to 1,000 thousand, which is 1 million.
  const larger = units[index - 1];
  const [size, word] =
    larger && roundToTenths(value / unit[0]) * unit[0] >= larger[0] ? larger : unit;

  return `${scaledNumber(roundToTenths(value / size), locale)}${word}`;
}

/** For an axis or a tight headline, where £154.3k reads faster than £154,300.50. */
export function formatMoneyCompact(value: Money, locale?: string): string {
  const style = styleFor(value, locale);
  const chosen = style?.locale ?? locale ?? DEFAULT_LOCALE;
  const units = COMPACT_UNITS.get(chosen);

  if (!units) {
    return formatMoney(value, locale);
  }

  const sign = value.amountMinor < 0 ? '-' : '';
  const number = compactNumber(Math.abs(inMajorUnits(value, chosen)), chosen, units);
  const mark = style ? `${style.symbol}\u00a0` : currencyMark(value.currency, chosen);

  return `${sign}${mark}${number}`;
}

export function formatCount(value: number, locale: string = DEFAULT_LOCALE): string {
  return numberFormat(locale).format(value);
}

/** Takes a share from 0 to 1. */
export function formatPercent(share: number, locale: string = DEFAULT_LOCALE): string {
  // Rounded here, half away from zero as ICU does: Hermes rounds half to even, 12.5% to 12% (994).
  const percent = roundHalfUp(share * 100);

  return numberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(percent / 100);
}

/** "1 ticket", "1,240 tickets". Pass `plural` where adding an s isn't right. */
export function formatPlural(count: number, singular: string, plural = `${singular}s`): string {
  return `${formatCount(count)} ${count === 1 ? singular : plural}`;
}

/** For dates with no event to take a timezone from, in the UK's time. */
export function formatDate(value: Date | string, locale: string = DEFAULT_LOCALE): string {
  return dateFormat(locale, { dateStyle: 'medium', timeZone: HOME_TIME_ZONE }).format(
    new Date(value),
  );
}

type ZonedOptions = { timeZone: string; locale?: string };

export function formatDateTime(
  value: Date | string,
  { timeZone, locale = DEFAULT_LOCALE }: ZonedOptions,
): string {
  const instant = new Date(value);
  // The date and the time apart, then joined as Node and browsers join them in English: Hermes
  // joins `dateStyle` and `timeStyle` with "at" (decision 994).
  const date = dateFormat(locale, { dateStyle: 'medium', timeZone }).format(instant);
  const time = dateFormat(locale, { timeStyle: 'short', timeZone }).format(instant);

  return `${date}, ${time} ${timeZoneName(value, timeZone, locale)}`;
}

/** "Fri, 2 Jul 2027", for a ticket or a heading where the weekday helps. */
export function formatLongDate(
  value: Date | string,
  { timeZone, locale = DEFAULT_LOCALE }: ZonedOptions,
): string {
  return dateFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone,
  }).format(new Date(value));
}

export function formatTime(
  value: Date | string,
  { timeZone, locale = DEFAULT_LOCALE }: ZonedOptions,
): string {
  return dateFormat(locale, { timeStyle: 'short', timeZone }).format(new Date(value));
}

/** "2 Jul", for a chart's axis. */
export function formatDayMonth(
  value: Date | string,
  { timeZone, locale = DEFAULT_LOCALE }: ZonedOptions,
): string {
  return dateFormat(locale, { day: 'numeric', month: 'short', timeZone }).format(new Date(value));
}

/**
 * A zero offset, which Node and Chromium spell differently. Node's ICU says `GMT` and Chromium's
 * says `GMT+0` for `Europe/London` in winter, and that is the **only** case where the two differ:
 * `BST`, `CEST`, `GMT-5`, `GMT+5:30` and `UTC` all match, measured on 7 November 2026.
 */
const ZERO_OFFSET = /^GMT[+-]0(?::00)?$/;

/**
 * The zone's short name, spelled the same wherever it runs.
 *
 * **Why the normalisation is here and not at a call site.** A date formatted on the server and
 * then formatted again in the browser has to produce the same characters, or React throws away
 * the tree and says so: one hydration mismatch per row of a table, such as `31 Oct 2026, 13:44 GMT`
 * against `31 Oct 2026, 13:44 GMT+0` in the event's Orders list (doc 14, decisions 339 and 340).
 * `format.spec.ts` and `apps/web/src/lib/zone-names.spec.ts` assert the same strings in Node and
 * in Chromium, so a future divergence fails a test instead of a page.
 */
/** The zone's short name, as English writes it, such as `GMT+5:45` or `BST`. */
export function timeZoneLabel(value: Date | string, timeZone: string): string {
  return timeZoneName(value, timeZone, DEFAULT_LOCALE);
}

/** How far the zone's clock is from UTC at that moment, in minutes: 345 in Nepal. */
function offsetMinutes(instant: Date, timeZone: string): number {
  const parts = dateFormat(DEFAULT_LOCALE, {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  }).formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((each) => each.type === type)?.value ?? 0);
  const wallClock = Date.UTC(
    part('year'),
    part('month') - 1,
    part('day'),
    part('hour'),
    part('minute'),
  );

  // The wall clock is read to the minute, so the instant is too: 47 seconds past it would
  // otherwise round Nepal's 345 minutes to 344, and London's 0 to -1 (found on Hermes, M5).
  const minute = Math.floor(instant.getTime() / 60_000) * 60_000;

  return Math.round((wallClock - minute) / 60_000);
}

/** "GMT-5", "GMT+5:45": an offset as English writes one when the zone has no short name. */
function offsetLabel(minutes: number): string {
  const sign = minutes < 0 ? '-' : '+';
  const hours = Math.floor(Math.abs(minutes) / 60);
  const rest = Math.abs(minutes) % 60;

  return `GMT${sign}${String(hours)}${rest === 0 ? '' : `:${String(rest).padStart(2, '0')}`}`;
}

function timeZoneName(value: Date | string, timeZone: string, locale: string): string {
  const instant = new Date(value);
  const parts = dateFormat(locale, { timeZone, timeZoneName: 'short' }).formatToParts(instant);
  const name = parts.find((part) => part.type === 'timeZoneName')?.value ?? timeZone;

  if (name !== 'GMT' && !ZERO_OFFSET.test(name)) {
    return name;
  }

  // Hermes names every zone it has no short name for "GMT", Kathmandu and New York too (994).
  const offset = offsetMinutes(instant, timeZone);

  return offset === 0 ? 'GMT' : offsetLabel(offset);
}
