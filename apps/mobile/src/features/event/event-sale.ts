import type { PublicAvailability, PublicTicket } from '@mela/contracts';

type Money = PublicTicket['price'];

/**
 * What the event page's bar offers (decision 1038), read from availability, which is advisory: the
 * hold decides (doc 08). On sale, with its price line; not yet, with when it opens; paused; sold
 * out; ended; or cancelled. `none` is an event with nothing for sale at all.
 */
export type Sale =
  | { kind: 'onSale'; fromPrice: Money | null; fromPaidPrice: Money | null }
  | { kind: 'soon'; opensAt: string | null }
  | { kind: 'paused' }
  | { kind: 'soldOut' }
  | { kind: 'ended' }
  | { kind: 'cancelled' }
  | { kind: 'none' };

const byPrice = (a: Pick<PublicTicket, 'price'>, b: Pick<PublicTicket, 'price'>) =>
  a.price.amountMinor - b.price.amountMinor;

type Ticket = PublicAvailability['categories'][number]['tickets'][number];

/** On sale: from the API's all-in price, and the cheapest paid ticket beside a free one. */
function onSale(tickets: readonly Ticket[], fromPrice: Money | null): Sale {
  const paid = tickets.filter(({ price }) => price.amountMinor > 0).sort(byPrice);
  const cheapest = [...tickets].sort(byPrice)[0];
  const isFree = (cheapest?.price.amountMinor ?? 0) === 0;

  return {
    kind: 'onSale',
    fromPrice: fromPrice ?? cheapest?.price ?? null,
    fromPaidPrice: isFree ? (paid[0]?.price ?? null) : null,
  };
}

/** Nothing on sale now: opening soon, paused, gone, or nothing to sell at all. */
function notOnSale(tickets: readonly Ticket[]): Sale {
  const opening = tickets
    .filter(({ state }) => state === 'NOT_YET' || state === 'NEXT_RELEASE')
    .map(({ salesStartsAt }) => salesStartsAt);

  if (opening.length > 0) {
    return {
      kind: 'soon',
      opensAt: opening.filter((at): at is string => at !== null).sort()[0] ?? null,
    };
  }

  if (tickets.some(({ state }) => state === 'PAUSED')) {
    return { kind: 'paused' };
  }

  if (tickets.some(({ state }) => state === 'SOLD_OUT')) {
    return { kind: 'soldOut' };
  }

  return tickets.length > 0 ? { kind: 'ended' } : { kind: 'none' };
}

export function saleOf(availability: PublicAvailability): Sale {
  if (availability.saleStatus === 'CANCELLED') {
    return { kind: 'cancelled' };
  }

  if (availability.saleStatus === 'ENDED') {
    return { kind: 'ended' };
  }

  const tickets = availability.categories.flatMap((category) => category.tickets);
  const forSale = tickets.filter(({ state }) => state === 'ON_SALE');

  return forSale.length > 0 ? onSale(forSale, availability.fromPrice) : notOnSale(tickets);
}
