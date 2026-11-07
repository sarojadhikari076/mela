import { describe, expect, it } from 'vitest';

import {
  attendeeFields,
  missingTickets,
  newManualCode,
  ticketCount,
  type TicketableOrder,
} from './order-tickets.js';

/**
 * Doc 18's Phase 5, item 4. `ticketing` had no unit specs, and this file is where **issuing is
 * idempotent** (doc 00, rule 4). `missingTickets` is what makes a replayed `order.paid` job issue
 * nothing the second time: get it wrong and a buyer gets two of every ticket and the gate admits
 * each of them once, or gets none and the order is paid with nothing to show.
 *
 * It is also where add-ons stop being admissions. A T-shirt with a QR code is a T-shirt that
 * opens a gate.
 */
const item = (id: string, quantity: number, itemType = 'ADMISSION', attendees: unknown = []) => ({
  id,
  itemType,
  quantity,
  nameSnapshot: 'Weekend Pass',
  attendees,
});

const order = (...items: ReturnType<typeof item>[]): TicketableOrder => ({
  email: 'ada@example.com',
  items,
});

describe('how many tickets an order is owed', () => {
  it('is one per quantity of an admission', () => {
    expect(ticketCount(order(item('a', 3)))).toBe(3);
  });

  it('adds up across lines', () => {
    expect(ticketCount(order(item('a', 2), item('b', 1)))).toBe(3);
  });

  /** A gate admits people. Nothing else on the order is a person. */
  it.each(['ADD_ON', 'MERCHANDISE', 'PARKING', 'CAMPING', 'FOOD_AND_DRINK', 'UPGRADE', 'OTHER'])(
    'owes nothing for a %s line',
    (itemType) => {
      expect(ticketCount(order(item('a', 4, itemType)))).toBe(0);
    },
  );

  it('counts the admissions in a mixed order and nothing else', () => {
    expect(ticketCount(order(item('a', 2), item('b', 5, 'MERCHANDISE'), item('c', 1)))).toBe(3);
  });

  it('owes nothing for an empty order', () => {
    expect(ticketCount(order())).toBe(0);
  });
});

describe('what an order is still owed', () => {
  const two = order(item('a', 2));

  it('is everything when nothing is issued', () => {
    expect(missingTickets(two, []).map(({ position }) => position)).toEqual([0, 1]);
  });

  it('is nothing once every place is filled', () => {
    expect(
      missingTickets(two, [
        { orderItemId: 'a', position: 0 },
        { orderItemId: 'a', position: 1 },
      ]),
    ).toEqual([]);
  });

  /**
   * The case the whole file exists for: a job that died after writing one ticket. A repeat must
   * issue the second and not a third.
   */
  it('is only the place that is empty, after a half-finished run', () => {
    const missing = missingTickets(two, [{ orderItemId: 'a', position: 0 }]);

    expect(missing).toHaveLength(1);
    expect(missing[0]).toMatchObject({ position: 1 });
  });

  /** Positions are per line, so place 0 of one line is not place 0 of another. */
  it('tells two lines apart at the same position', () => {
    const missing = missingTickets(order(item('a', 1), item('b', 1)), [
      { orderItemId: 'a', position: 0 },
    ]);

    expect(missing.map(({ item: line }) => line.id)).toEqual(['b']);
  });

  /** A ticket for a line that is no longer on the order fills nothing. */
  it('ignores a ticket that belongs to no current line', () => {
    expect(missingTickets(two, [{ orderItemId: 'gone', position: 0 }])).toHaveLength(2);
  });

  it('is nothing for an order with no admissions, however many tickets exist', () => {
    expect(missingTickets(order(item('a', 3, 'MERCHANDISE')), [])).toEqual([]);
  });
});

describe('a code read aloud at the door', () => {
  /** I and 1, L and 1, O and 0 are the pairs somebody mishears or mistypes. */
  it('never contains a character that can be heard two ways', () => {
    const codes = Array.from({ length: 200 }, () => newManualCode()).join('');

    expect(codes).not.toMatch(/[ILO01]/);
    expect(codes).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]+$/);
  });

  it('is eight characters', () => {
    expect(newManualCode()).toHaveLength(8);
  });

  it('is not the same code twice', () => {
    expect(new Set(Array.from({ length: 50 }, () => newManualCode())).size).toBe(50);
  });
});

describe('the attendee a ticket is for', () => {
  const named = [
    { position: 0, name: 'Grace Hopper', email: 'grace@example.com', sendTicket: true },
  ];

  it('takes the name and address given for that place', () => {
    expect(attendeeFields(order(), named, 0)).toEqual({
      attendeeName: 'Grace Hopper',
      attendeeEmail: 'grace@example.com',
      attendeeEmailRequested: true,
    });
  });

  it('leaves a place with nobody named empty', () => {
    expect(attendeeFields(order(), named, 1)).toEqual({
      attendeeName: '',
      attendeeEmail: '',
      attendeeEmailRequested: false,
    });
  });

  it('sends nothing extra when the buyer names themselves', () => {
    const self = [{ position: 0, name: 'Ada Byron', email: 'ada@example.com', sendTicket: true }];

    expect(attendeeFields(order(), self, 0).attendeeEmailRequested).toBe(false);
  });

  it('sends nothing when an address is given but not asked to be sent to', () => {
    const quiet = [
      { position: 0, name: 'Grace Hopper', email: 'grace@example.com', sendTicket: false },
    ];

    expect(attendeeFields(order(), quiet, 0)).toMatchObject({
      attendeeName: 'Grace Hopper',
      attendeeEmailRequested: false,
    });
  });

  it('refuses a stored attendee list that is not one', () => {
    expect(() => attendeeFields(order(), { position: 0 }, 0)).toThrow();
  });
});
