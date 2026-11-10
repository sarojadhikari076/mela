import { DEFAULT_CURRENCY } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';

/** Prices on the marketing pages, which only quote pounds. */
export const gbp = (amountMinor: number) =>
  formatMoney({ amountMinor, currency: DEFAULT_CURRENCY });
