import type { Money } from '@ticketpulse/pricing';

const DEFAULT_LOCALE = 'en-GB';

export function formatMoney(value: Money, locale: string = DEFAULT_LOCALE): string {
  const formatter = new Intl.NumberFormat(locale, { style: 'currency', currency: value.currency });
  const { maximumFractionDigits = 0 } = formatter.resolvedOptions();

  return formatter.format(value.amountMinor / 10 ** maximumFractionDigits);
}

export function formatDateTime(
  value: Date | string,
  { timeZone, locale = DEFAULT_LOCALE }: { timeZone: string; locale?: string },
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

function timeZoneName(value: Date | string, timeZone: string, locale: string): string {
  const parts = new Intl.DateTimeFormat(locale, { timeZone, timeZoneName: 'short' }).formatToParts(
    new Date(value),
  );

  return parts.find((part) => part.type === 'timeZoneName')?.value ?? timeZone;
}
