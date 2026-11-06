import { randomInt } from 'node:crypto';

import { lineAttendeeSchema } from '@ticketpulse/contracts';
import { z } from 'zod';

const ADMISSION = 'ADMISSION';
/** No I, L, O, 0 or 1, so a code read aloud at the door can't be heard two ways. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 8;
const attendeesSchema = z.array(lineAttendeeSchema);

/** Only what issuing a ticket reads, so this file needs no Prisma row and no other module. */
export type TicketableItem = {
  id: string;
  itemType: string;
  quantity: number;
  nameSnapshot: string;
  attendees: unknown;
};

export type TicketableOrder = { email: string; items: readonly TicketableItem[] };

/** One admission per quantity. Add-ons, merchandise and parking are not admitted at a gate. */
function wanted(order: TicketableOrder): TicketPlace[] {
  return order.items
    .filter(({ itemType }) => itemType === ADMISSION)
    .flatMap((item) =>
      Array.from({ length: item.quantity }, (_, position) => ({ item, position })),
    );
}

export type TicketPlace = { item: TicketableItem; position: number };

export type IssuedPlace = { orderItemId: string; position: number };

export function ticketCount(order: TicketableOrder): number {
  return wanted(order).length;
}

/** What the order is owed and hasn't got, so a repeat of the job issues only what's left. */
export function missingTickets(
  order: TicketableOrder,
  issued: readonly IssuedPlace[],
): TicketPlace[] {
  return wanted(order).filter(
    ({ item, position }) =>
      !issued.some((ticket) => ticket.orderItemId === item.id && ticket.position === position),
  );
}

export function newManualCode(): string {
  return Array.from({ length: CODE_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
}

/** The buyer already gets every ticket, so naming themselves sends nothing extra. */
export function attendeeFields(order: TicketableOrder, attendees: unknown, position: number) {
  const attendee = attendeesSchema.parse(attendees).find((line) => line.position === position);

  return {
    attendeeName: attendee?.name ?? '',
    attendeeEmail: attendee?.email ?? '',
    attendeeEmailRequested: !!attendee?.sendTicket && attendee.email !== order.email,
  };
}
