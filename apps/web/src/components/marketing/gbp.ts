import { formatMoney } from '@ticketpulse/i18n';

/** Prices on the marketing pages, which only quote pounds. */
export const gbp = (amountMinor: number) => formatMoney({ amountMinor, currency: 'GBP' });
