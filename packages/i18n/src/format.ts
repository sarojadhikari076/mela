import type { Money } from '@ticketpulse/pricing';

const DEFAULT_LOCALE = 'en-GB';
/** Where a time with no event of its own is shown, since TicketPulse is UK-first. */
export const HOME_TIME_ZONE = 'Europe/London';

export function formatMoney(value: Money, locale: string = DEFAULT_LOCALE): string {
  const formatter = new Intl.NumberFormat(locale, { style: 'currency', currency: value.currency });
  const { maximumFractionDigits = 0 } = formatter.resolvedOptions();

  return formatter.format(value.amountMinor / 10 ** maximumFractionDigits);
}

/** For an axis or a tight headline, where £154k reads faster than £154,300.50. */
export function formatMoneyCompact(value: Money, locale: string = DEFAULT_LOCALE): string {
  const formatter = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: value.currency,
    notation: 'compact',
    maximumFractionDigits: 1,
  });

  return formatter.format(value.amountMinor / 100);
}

export function formatCount(value: number, locale: string = DEFAULT_LOCALE): string {
  return new Intl.NumberFormat(locale).format(value);
}

/** Takes a share from 0 to 1. */
export function formatPercent(share: number, locale: string = DEFAULT_LOCALE): string {
  return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(
    share,
  );
}

/** "1 ticket", "1,240 tickets". Pass `plural` where adding an s isn't right. */
export function formatPlural(count: number, singular: string, plural = `${singular}s`): string {
  return `${formatCount(count)} ${count === 1 ? singular : plural}`;
}

/** For dates with no event to take a timezone from, in the UK's time. */
export function formatDate(value: Date | string, locale: string = DEFAULT_LOCALE): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: HOME_TIME_ZONE }).format(
    new Date(value),
  );
}

type ZonedOptions = { timeZone: string; locale?: string };

export function formatDateTime(
  value: Date | string,
  { timeZone, locale = DEFAULT_LOCALE }: ZonedOptions,
): string {
  return new Intl.DateTimeFormat(locale, {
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
  return new Intl.DateTimeFormat(locale, {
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
  return new Intl.DateTimeFormat(locale, { timeStyle: 'short', timeZone }).format(new Date(value));
}

/** "2 Jul", for a chart's axis. */
export function formatDayMonth(
  value: Date | string,
  { timeZone, locale = DEFAULT_LOCALE }: ZonedOptions,
): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone }).format(
    new Date(value),
  );
}

function timeZoneName(value: Date | string, timeZone: string, locale: string): string {
  const parts = new Intl.DateTimeFormat(locale, { timeZone, timeZoneName: 'short' }).formatToParts(
    new Date(value),
  );

  return parts.find((part) => part.type === 'timeZoneName')?.value ?? timeZone;
}
