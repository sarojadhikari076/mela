import type { REFUND_KINDS, RefundSelection } from './orders.js';

type RefundChoices = {
  kind: (typeof REFUND_KINDS)[number];
  /** What was typed for `AMOUNT`, read as minor units by the caller; null when it isn't a number. */
  amountMinor: number | null;
  ticketIds: readonly string[];
  /** Add-ons by order item, with how many of each to take back, as typed. */
  addOns: Readonly<Record<string, number | string>>;
  includeFees: boolean;
  returnToSale: boolean;
  /** What the order can still give back: an amount above it is not a refund yet. */
  refundableMinor: number;
};

/**
 * What a refund form's choices ask for, or null while they ask for nothing that can be refunded
 * (decision 1063): one rule for the dashboard and Mela Business, which had each kept their own and
 * disagreed, the phone dropping add-ons and the web sending an amount past what was left. The
 * server still decides every amount but the one typed.
 */
export function refundSelection(choices: RefundChoices): RefundSelection | null {
  const { kind, amountMinor, ticketIds, addOns, includeFees, returnToSale } = choices;

  if (kind === 'AMOUNT') {
    return amountMinor !== null && amountMinor > 0 && amountMinor <= choices.refundableMinor
      ? { kind, ticketIds: [], items: [], includeFees: false, returnToSale: false, amountMinor }
      : null;
  }

  if (kind === 'FULL') {
    return { kind, ticketIds: [], items: [], includeFees, returnToSale };
  }

  const items = Object.entries(addOns).flatMap(([orderItemId, given]) => {
    const quantity = Number(given);

    return Number.isInteger(quantity) && quantity > 0 ? [{ orderItemId, quantity }] : [];
  });

  return ticketIds.length + items.length > 0
    ? { kind, ticketIds: [...ticketIds], items, includeFees, returnToSale }
    : null;
}
