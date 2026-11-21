import type { ManifestTicket } from '@mela/contracts';

import { liveAdmission, type DoorState } from './door-state.js';

/** Shorter than this, a search would list half the event. */
export const MIN_SEARCH_LENGTH = 2;

/** When a ticket got in and who let it in: this phone's own scans first, then what the manifest knows. */
export function admissionOf(state: DoorState, ticketId: string) {
  const local = state.recent[ticketId];
  const known = liveAdmission(state, ticketId);

  return { admittedAt: local?.at ?? known?.at, byName: local?.byName ?? known?.byName ?? '' };
}

/** One order a search found: who booked it, and its tickets. */
export type FoundOrder = { code: string; buyerName: string; tickets: ManifestTicket[] };

/**
 * The tickets found, one group per order, in the order they were found, so a group at the gate
 * can be let in together (decision 796).
 */
export function ordersOf(tickets: ManifestTicket[]): FoundOrder[] {
  const orders = new Map<string, FoundOrder>();

  for (const ticket of tickets) {
    const order = orders.get(ticket.orderCode) ?? {
      code: ticket.orderCode,
      buyerName: ticket.buyerName,
      tickets: [],
    };

    order.tickets.push(ticket);
    orders.set(ticket.orderCode, order);
  }

  return [...orders.values()];
}
