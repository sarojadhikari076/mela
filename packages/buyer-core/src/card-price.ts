import type { PublicEventCard } from '@mela/contracts';

type Money = NonNullable<PublicEventCard['fromPrice']>;

export type CardPrice = { key: 'free' } | { key: 'freeAndFrom' | 'from'; price: Money } | null;

/**
 * The price line on an event card (decision 788): "Free", "Free · from Rs 1,575", "From Rs 1,575",
 * or nothing while nothing is on sale. All-in, from the server.
 */
export function cardPrice({
  fromPrice,
  fromPaidPrice,
}: Pick<PublicEventCard, 'fromPrice' | 'fromPaidPrice'>): CardPrice {
  if (!fromPrice) {
    return null;
  }

  if (fromPrice.amountMinor > 0) {
    return { key: 'from', price: fromPrice };
  }

  return fromPaidPrice ? { key: 'freeAndFrom', price: fromPaidPrice } : { key: 'free' };
}
