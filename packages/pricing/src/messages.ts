/**
 * What a paid ticket message costs an organiser (decision 447), in the event currency's minor
 * units, per SMS segment. Only rupees for now, where Mela collects and can deduct charges from a
 * payout. The figure stands in for Sparrow's written quote (doc 16), which sets the real one.
 */
const MESSAGE_PRICES: Readonly<Record<string, Readonly<Record<string, number>>>> = {
  NPR: { SMS: 200 },
};

/** Null where the channel isn't offered in that currency, so a caller can't mistake it for free. */
export function messagePriceFor(currency: string, channel: string): number | null {
  return MESSAGE_PRICES[currency]?.[channel] ?? null;
}

/** The charge for what the gateway accepted. A currency with no price is a bug, never zero. */
export function messageCharge(currency: string, channel: string, segments: number): number {
  const price = messagePriceFor(currency, channel);

  if (price === null) {
    throw new Error(`No ${channel} price in ${currency}`);
  }

  return price * segments;
}
