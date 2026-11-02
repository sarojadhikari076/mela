import { lineAttendeeSchema, type CheckoutDetails } from '@ticketpulse/contracts';
import { z } from 'zod';

import { AttendeeNotValidError } from './checkout-errors.js';

const ADMISSION = 'ADMISSION';

const attendeesSchema = z.array(lineAttendeeSchema);

export type LineAttendee = z.infer<typeof lineAttendeeSchema>;

export function parseAttendees(value: unknown): LineAttendee[] {
  return attendeesSchema.parse(value);
}

/**
 * Groups them by line. Tickets come from what's paid for, so an attendee can name one of those and
 * never add one: doc 09's ticket count mismatch. Anyone left blank is simply the buyer.
 */
export function resolveAttendees(
  items: readonly { id: string; itemType: string; quantity: number }[],
  attendees: CheckoutDetails['attendees'],
): Map<string, LineAttendee[]> {
  const byItem = new Map<string, LineAttendee[]>(items.map(({ id }) => [id, []]));

  for (const { checkoutItemId, position, name, email, sendTicket } of attendees) {
    const item = items.find(({ id }) => id === checkoutItemId);
    const line = byItem.get(checkoutItemId);

    if (
      !item ||
      !line ||
      item.itemType !== ADMISSION ||
      position >= item.quantity ||
      line.some((attendee) => attendee.position === position)
    ) {
      throw new AttendeeNotValidError();
    }

    if (name !== '' || email !== '') {
      line.push({ position, name, email, sendTicket });
    }
  }

  return byItem;
}
