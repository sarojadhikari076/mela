import type { RefundSelection } from '@mela/contracts';
import { shareOf } from '@mela/pricing';

import { RefundSelectionInvalidError, TicketsNotIssuedError } from './refund-errors.js';

export type ItemRefund = { orderItemId: string; quantity: number };

type QuoteItem = {
  id: string;
  itemType: string;
  unitPriceMinor: number;
  quantity: number;
  discountMinor: number;
  buyerFeeMinor: number;
  refundedQuantity: number;
};

type QuoteTicket = { id: string; orderItemId: string; position: number; status: string };

export type QuoteOrder = {
  totalMinor: number;
  refundedMinor: number;
  items: QuoteItem[];
  tickets: QuoteTicket[];
  /** Refunds in progress, whose money and items are spoken for. */
  pending: { amountMinor: number; ticketIds: string[]; items: ItemRefund[] }[];
};

export type RefundQuote = {
  amountMinor: number;
  maximumMinor: number;
  ticketIds: string[];
  items: ItemRefund[];
};

const ADMISSION = 'ADMISSION';

function unitValue(item: QuoteItem, position: number, includeFees: boolean): number {
  const { quantity, unitPriceMinor, discountMinor, buyerFeeMinor } = item;
  const price = unitPriceMinor - shareOf(discountMinor, quantity, position);

  return price + (includeFees ? shareOf(buyerFeeMinor, quantity, position) : 0);
}

function refundableMinor({ totalMinor, refundedMinor, pending }: QuoteOrder): number {
  return (
    totalMinor - refundedMinor - pending.reduce((sum, { amountMinor }) => sum + amountMinor, 0)
  );
}

function pendingTicketIds({ pending }: QuoteOrder): Set<string> {
  return new Set(pending.flatMap(({ ticketIds }) => ticketIds));
}

function itemsInProgress({ pending }: QuoteOrder, itemId: string): number {
  return pending
    .flatMap(({ items }) => items)
    .filter(({ orderItemId }) => orderItemId === itemId)
    .reduce((sum, { quantity }) => sum + quantity, 0);
}

/** Fewer tickets than places paid for: the worker hasn't issued them all yet. */
function ticketsStillIssuing({ items, tickets }: QuoteOrder): boolean {
  const owed = items
    .filter(({ itemType }) => itemType === ADMISSION)
    .reduce((sum, { quantity }) => sum + quantity, 0);

  return tickets.length < owed;
}

function openTickets(order: QuoteOrder): QuoteTicket[] {
  const refunding = pendingTicketIds(order);

  return order.tickets.filter(({ id, status }) => status === 'VALID' && !refunding.has(id));
}

/** Add-ons and the like, counted from the first one nobody has refunded yet. */
function openUnits(order: QuoteOrder): { item: QuoteItem; left: number; first: number }[] {
  return order.items
    .filter(({ itemType }) => itemType !== ADMISSION)
    .map((item) => {
      const first = item.refundedQuantity + itemsInProgress(order, item.id);

      return { item, first, left: item.quantity - first };
    })
    .filter(({ left }) => left > 0);
}

function valueOfTickets(order: QuoteOrder, tickets: QuoteTicket[], includeFees: boolean): number {
  return tickets.reduce((sum, { orderItemId, position }) => {
    const item = order.items.find(({ id }) => id === orderItemId);

    return sum + (item ? unitValue(item, position, includeFees) : 0);
  }, 0);
}

function valueOfUnits(item: QuoteItem, first: number, count: number, includeFees: boolean) {
  return Array.from({ length: count }, (_, index) => first + index).reduce(
    (sum, position) => sum + unitValue(item, position, includeFees),
    0,
  );
}

/** Doc 07. Every amount comes from here, so what's shown is what's sent to the provider. */
export function quoteRefund(order: QuoteOrder, selection: RefundSelection): RefundQuote {
  const maximumMinor = refundableMinor(order);

  if (selection.kind === 'AMOUNT') {
    const amountMinor = selection.amountMinor ?? 0;

    if (amountMinor > maximumMinor) {
      throw new RefundSelectionInvalidError('That is more than is left to refund.');
    }

    return { amountMinor, maximumMinor, ticketIds: [], items: [] };
  }

  if (ticketsStillIssuing(order)) {
    throw new TicketsNotIssuedError();
  }

  const { includeFees } = selection;
  const open = openTickets(order);
  const units = openUnits(order);

  if (selection.kind === 'FULL') {
    const value =
      valueOfTickets(order, open, includeFees) +
      units.reduce(
        (sum, { item, first, left }) => sum + valueOfUnits(item, first, left, includeFees),
        0,
      );

    return {
      // With fees, this also gives back anything a rounding or an earlier amount left over.
      amountMinor: includeFees ? maximumMinor : Math.min(value, maximumMinor),
      maximumMinor,
      ticketIds: open.map(({ id }) => id),
      items: units.map(({ item, left }) => ({ orderItemId: item.id, quantity: left })),
    };
  }

  // The contract refuses duplicates, and so does this, because what follows turns a list into an
  // amount: one ticket named twice would be valued twice, and the same add-on in two entries would
  // pass the `left` check separately while summing past it. Money is not somewhere to trust one
  // boundary. Decision 369.
  if (new Set(selection.ticketIds).size !== selection.ticketIds.length) {
    throw new RefundSelectionInvalidError('Each ticket can only be chosen once.');
  }

  const chosenItems = selection.items.map(({ orderItemId }) => orderItemId);

  if (new Set(chosenItems).size !== chosenItems.length) {
    throw new RefundSelectionInvalidError('Each item can only be chosen once.');
  }

  const tickets = selection.ticketIds.map((ticketId) => {
    const ticket = open.find(({ id }) => id === ticketId);

    if (!ticket) {
      throw new RefundSelectionInvalidError('A chosen ticket has already been refunded.');
    }

    return ticket;
  });
  const itemsValue = selection.items.reduce((sum, { orderItemId, quantity }) => {
    const unit = units.find(({ item }) => item.id === orderItemId);

    if (!unit || quantity > unit.left) {
      throw new RefundSelectionInvalidError('A chosen item has already been refunded.');
    }

    return sum + valueOfUnits(unit.item, unit.first, quantity, includeFees);
  }, 0);

  if (tickets.length === 0 && selection.items.length === 0) {
    throw new RefundSelectionInvalidError('Choose at least one ticket or item.');
  }

  return {
    amountMinor: Math.min(valueOfTickets(order, tickets, includeFees) + itemsValue, maximumMinor),
    maximumMinor,
    ticketIds: selection.ticketIds,
    items: selection.items,
  };
}
