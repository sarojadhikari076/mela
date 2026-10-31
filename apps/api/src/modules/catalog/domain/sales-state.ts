import type { EventView, TicketSalesState, TicketStatus } from '@ticketpulse/contracts';

export type SalesTicket = {
  id: string;
  status: TicketStatus;
  salesStartsAt: Date | null;
  salesEndsAt: Date | null;
  releaseAfterId: string | null;
  /** The tightest of the ticket's pools. */
  available: number;
};

export type SalesEvent = { status: EventView['status']; endsAt: Date };

const FINISHED_STATES: ReadonlySet<TicketSalesState> = new Set(['SOLD_OUT', 'ENDED', 'ARCHIVED']);

/**
 * What a ticket's status, dates and stock mean right now. Never stored, because it changes with
 * the clock and with every sale. Checkout must use this, so a buyer can't reach a closed ticket.
 */
export function resolveSalesStates(
  tickets: readonly SalesTicket[],
  event: SalesEvent,
  now: Date,
): Map<string, TicketSalesState> {
  const byId = new Map(tickets.map((ticket) => [ticket.id, ticket]));
  const states = new Map<string, TicketSalesState>();

  function waitingForRelease({ id, releaseAfterId }: SalesTicket, seen: Set<string>): boolean {
    const earlier = releaseAfterId === null ? undefined : byId.get(releaseAfterId);

    if (!earlier) {
      return false;
    }

    // Writes refuse cycles, so this only stops bad data from hanging the request.
    return seen.has(earlier.id) || !FINISHED_STATES.has(resolve(earlier, new Set([...seen, id])));
  }

  function resolve(ticket: SalesTicket, seen: Set<string>): TicketSalesState {
    const known = states.get(ticket.id);

    if (known) {
      return known;
    }

    const state = derive(ticket, seen);

    states.set(ticket.id, state);

    return state;
  }

  function derive(ticket: SalesTicket, seen: Set<string>): TicketSalesState {
    const { status, salesStartsAt, salesEndsAt, available } = ticket;

    if (status !== 'ACTIVE') {
      return status;
    }

    if (
      event.status === 'CANCELLED' ||
      event.status === 'ARCHIVED' ||
      now >= event.endsAt ||
      (salesEndsAt !== null && now >= salesEndsAt)
    ) {
      return 'ENDED';
    }

    if (available <= 0) {
      return 'SOLD_OUT';
    }

    if (waitingForRelease(ticket, seen)) {
      return 'WAITING_FOR_RELEASE';
    }

    if (salesStartsAt !== null && now < salesStartsAt) {
      return 'SCHEDULED';
    }

    return event.status === 'PUBLISHED' ? 'ON_SALE' : 'READY';
  }

  for (const ticket of tickets) {
    resolve(ticket, new Set());
  }

  return states;
}

/** Whether releasing `ticketId` after `releaseAfterId` would make tickets wait on each other. */
export function createsReleaseCycle(
  ticketId: string,
  releaseAfterId: string,
  releaseAfterById: ReadonlyMap<string, string | null>,
): boolean {
  const seen = new Set<string>();
  let current: string | null | undefined = releaseAfterId;

  while (current != null && !seen.has(current)) {
    if (current === ticketId) {
      return true;
    }

    seen.add(current);
    current = releaseAfterById.get(current);
  }

  return false;
}
