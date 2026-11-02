import { describe, expect, it } from 'vitest';

import { AttendeeNotValidError } from './checkout-errors.js';
import { resolveAttendees } from './checkout-attendees.js';

const ticket = { id: '019a0000-0000-7000-8000-000000000001', itemType: 'ADMISSION', quantity: 2 };
const addOn = { id: '019a0000-0000-7000-8000-000000000002', itemType: 'ADD_ON', quantity: 1 };
const attendee = {
  checkoutItemId: ticket.id,
  position: 0,
  name: 'Grace Hopper',
  email: 'grace@example.com',
  sendTicket: true,
};

describe('resolveAttendees', () => {
  it('groups attendees by line, and leaves out anyone blank', () => {
    const resolved = resolveAttendees(
      [ticket, addOn],
      [attendee, { ...attendee, position: 1, name: '', email: '', sendTicket: false }],
    );

    expect(resolved.get(ticket.id)).toEqual([
      { position: 0, name: 'Grace Hopper', email: 'grace@example.com', sendTicket: true },
    ]);
    expect(resolved.get(addOn.id)).toEqual([]);
  });

  it.each([
    ['a line that is not on this checkout', { checkoutItemId: 'nope' }],
    ['more tickets than were bought', { position: 2 }],
    ['something with no ticket', { checkoutItemId: addOn.id }],
  ])('refuses %s', (_, change) => {
    expect(() => resolveAttendees([ticket, addOn], [{ ...attendee, ...change }])).toThrow(
      AttendeeNotValidError,
    );
  });

  it('refuses two people for one ticket', () => {
    expect(() => resolveAttendees([ticket], [attendee, attendee])).toThrow(AttendeeNotValidError);
  });
});
