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
  display: 'narrowSymbol';
  trailingZeros: 'auto' | 'stripIfInteger';
};

/**
 * How a currency is written when the caller names no locale (decisions 432 and 731). Rupees are
 * grouped in lakh and crore, marked Rs and written whole, as Nepal writes them: Rs 1,20,000, and
 * Rs 1,20,000.50 only when there are paisa. Never NPR 120,000.00.
 */
const CURRENCY_STYLES: ReadonlyMap<string, CurrencyStyle> = new Map([
  ['NPR', { locale: 'en-IN', display: 'narrowSymbol', trailingZeros: 'stripIfInteger' }],
]);

function moneyOptions(value: Money, locale: string | undefined) {
  const style = locale === undefined ? CURRENCY_STYLES.get(value.currency) : undefined;

  return {
    locale: style?.locale ?? locale ?? DEFAULT_LOCALE,
    options: {
      style: 'currency',
      currency: value.currency,
      ...(style && {
        currencyDisplay: style.display,
        trailingZeroDisplay: style.trailingZeros,
      }),
    } satisfies Intl.NumberFormatOptions,
  };
}

export function formatMoney(value: Money, locale?: string): string {
  const { locale: chosen, options } = moneyOptions(value, locale);

  return numberFormat(chosen, options).format(inMajorUnits(value, chosen));
}

/**
 * The sign a price in this currency is written with, written the way `formatMoney` writes it: £,
 * A$, Rs. For a field's label, so "Price (Rs)" names the same mark the price under it shows.
 */
export function currencySymbol(currency: string): string {
  const { locale, options } = moneyOptions({ amountMinor: 0, currency }, undefined);
  const parts = numberFormat(locale, options).formatToParts(0);

  return parts.find(({ type }) => type === 'currency')?.value ?? currency;
}

/** For an axis or a tight headline, where £154k reads faster than £154,300.50. */
export function formatMoneyCompact(value: Money, locale?: string): string {
  const { locale: chosen, options } = moneyOptions(value, locale);

  return numberFormat(chosen, {
    ...options,
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(inMajorUnits(value, chosen));
}

export function formatCount(value: number, locale: string = DEFAULT_LOCALE): string {
  return numberFormat(locale).format(value);
}

/** Takes a share from 0 to 1. */
export function formatPercent(share: number, locale: string = DEFAULT_LOCALE): string {
  return numberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(share);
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
  return dateFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  })
    .formatToParts(new Date(value))
    .map((part) => part.value)
    .join('')
    .concat(' ', timeZoneName(value, timeZone, locale));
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

function timeZoneName(value: Date | string, timeZone: string, locale: string): string {
  const parts = dateFormat(locale, { timeZone, timeZoneName: 'short' }).formatToParts(
    new Date(value),
  );
  const name = parts.find((part) => part.type === 'timeZoneName')?.value ?? timeZone;

  return ZERO_OFFSET.test(name) ? 'GMT' : name;
}
