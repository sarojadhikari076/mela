import { isHomeNumber } from '@mela/contracts';
import {
  calculatePrice,
  type FeeMode,
  type FeeSchedule,
  type MessageChoice,
  type PriceResult,
} from '@mela/pricing';

import {
  AllocationSoldOutError,
  BoxOfficeTicketUnavailableError,
  NotAllocatedError,
} from './box-office-errors.js';

/** A ticket the box office can sell, as the catalog gives it. */
export type DoorTicket = {
  id: string;
  name: string;
  itemType: string;
  priceMinor: number;
  currency: string;
  /** Open stock: what is left for anyone, with sellers' allocations already out of it. */
  available: number;
  poolIds: string[];
};

/** What is set aside for the seller making the sale. */
export type SellerAllocation = { id: string; ticketTypeId: string; quantity: number; sold: number };

/** One line of a sale, and where its places come from. */
export type DoorLine = {
  ticket: DoorTicket;
  quantity: number;
  /** Null when it sells from open stock. */
  allocation: SellerAllocation | null;
};

type WantedLine = { ticketTypeId: string; quantity: number };

type MadeSale = { items: readonly WantedLine[]; doorPayment: string | null };
type AskedSale = { lines: readonly WantedLine[]; payment: string };

const mergedQuantities = (lines: readonly WantedLine[]): Map<string, number> => {
  const merged = new Map<string, number>();

  for (const { ticketTypeId, quantity } of lines) {
    merged.set(ticketTypeId, (merged.get(ticketTypeId) ?? 0) + quantity);
  }

  return merged;
};

/**
 * Whether a request is the sale that was already made (decision 1057): the same tickets in the
 * same numbers, however the lines were split, paid the same way. Who the buyer is isn't part of
 * it: a retry sends the same body, and the buyer doesn't change what was sold or for how much.
 */
export function isSameSale(made: MadeSale, asked: AskedSale): boolean {
  const before = mergedQuantities(made.items);
  const now = mergedQuantities(asked.lines);

  return (
    made.doorPayment === asked.payment &&
    before.size === now.size &&
    [...now].every(([ticketTypeId, quantity]) => before.get(ticketTypeId) === quantity)
  );
}

/**
 * Where each line's places come from (decision 457): what was set aside for this seller first,
 * and open stock otherwise, which a Seller may not touch. The database decides again in the
 * same transaction; this answers early with the reason.
 */
export function planDoorSale(
  wanted: readonly WantedLine[],
  tickets: readonly DoorTicket[],
  allocations: readonly SellerAllocation[],
  maySellOpenStock: boolean,
): DoorLine[] {
  const byTicket = new Map(tickets.map((ticket) => [ticket.id, ticket]));
  const allocated = new Map(allocations.map((allocation) => [allocation.ticketTypeId, allocation]));
  const merged = mergedQuantities(wanted);

  return [...merged].map(([ticketTypeId, quantity]) => {
    const ticket = byTicket.get(ticketTypeId);

    if (!ticket) {
      throw new BoxOfficeTicketUnavailableError();
    }

    const allocation = allocated.get(ticketTypeId) ?? null;

    if (allocation) {
      if (allocation.quantity - allocation.sold < quantity) {
        throw new AllocationSoldOutError();
      }

      return { ticket, quantity, allocation };
    }

    if (!maySellOpenStock) {
      throw new NotAllocatedError();
    }

    return { ticket, quantity, allocation: null };
  });
}

type PriceArgs = {
  lines: readonly DoorLine[];
  currency: string;
  feeMode: FeeMode;
  vatRateBp: number;
  /** The mobile the tickets are texted to, as E.164, or null. */
  textedTo: string | null;
  /** The organisation's fee and SMS prices now, as a new checkout would be charged (decision 495). */
  terms: { fee: FeeSchedule; sms: { home: number; abroad: number } | null };
};

/**
 * Exactly what checkout charges for the same tickets (decision 456): the organisation's fee under
 * the event's fee mode, and the SMS fee for a texted ticket, at home or abroad. No promo code at
 * the door.
 */
export function priceDoorSale({
  lines,
  currency,
  feeMode,
  vatRateBp,
  textedTo,
  terms,
}: PriceArgs): PriceResult {
  let message: MessageChoice | null = null;

  if (textedTo !== null) {
    if (terms.sms === null) {
      throw new RangeError(`No SMS fee in ${currency}`);
    }

    const feeMinor = isHomeNumber(textedTo, currency) ? terms.sms.home : terms.sms.abroad;

    message = { channel: 'SMS', feeMinor };
  }

  return calculatePrice({
    lines: lines.map(({ ticket, quantity }) => ({ unitPriceMinor: ticket.priceMinor, quantity })),
    currency,
    feeMode,
    feeSchedule: terms.fee,
    vatRateBp,
    message,
  });
}
