import { describe, expect, it } from 'vitest';

import { entryWindowFor, isWithinEntryWindow, type EntryWindow } from './entry-window.js';

const SATURDAY: EntryWindow = {
  ticketTypeId: '11111111-1111-4111-8111-111111111111',
  from: '2027-07-03T09:00:00.000Z',
  until: '2027-07-03T23:00:00.000Z',
};

const OPEN_ENDED: EntryWindow = {
  ticketTypeId: '22222222-2222-4222-8222-222222222222',
  from: '2027-07-04T09:00:00.000Z',
  until: null,
};

const at = (iso: string) => new Date(iso);

describe("finding a ticket type's window", () => {
  it('finds the one that belongs to this ticket', () => {
    expect(entryWindowFor([SATURDAY, OPEN_ENDED], OPEN_ENDED.ticketTypeId)).toBe(OPEN_ENDED);
  });

  /** Most tickets have none, and a ticket with none admits for the whole event. */
  it('is null for a ticket nobody gave a window', () => {
    expect(entryWindowFor([SATURDAY], OPEN_ENDED.ticketTypeId)).toBeNull();
    expect(entryWindowFor([], SATURDAY.ticketTypeId)).toBeNull();
  });
});

describe('whether a ticket admits now', () => {
  it('lets a ticket with no window in at any time', () => {
    expect(isWithinEntryWindow(null, at('2020-01-01T00:00:00.000Z'))).toBe(true);
  });

  it('lets someone in inside the window', () => {
    expect(isWithinEntryWindow(SATURDAY, at('2027-07-03T14:00:00.000Z'))).toBe(true);
  });

  it('turns someone away before it opens, and after it closes', () => {
    expect(isWithinEntryWindow(SATURDAY, at('2027-07-03T08:59:59.999Z'))).toBe(false);
    expect(isWithinEntryWindow(SATURDAY, at('2027-07-03T23:00:00.001Z'))).toBe(false);
  });

  /** Both ends count, because "from 10am until 11pm" includes 10am and 11pm to the person reading it. */
  it('includes both ends', () => {
    expect(isWithinEntryWindow(SATURDAY, at('2027-07-03T09:00:00.000Z'))).toBe(true);
    expect(isWithinEntryWindow(SATURDAY, at('2027-07-03T23:00:00.000Z'))).toBe(true);
  });

  it('leaves an open end open', () => {
    expect(isWithinEntryWindow(OPEN_ENDED, at('2030-01-01T00:00:00.000Z'))).toBe(true);
    expect(isWithinEntryWindow(OPEN_ENDED, at('2027-07-04T08:59:59.999Z'))).toBe(false);
    expect(isWithinEntryWindow({ ...OPEN_ENDED, from: null }, at('1999-01-01T00:00:00.000Z'))).toBe(
      true,
    );
  });

  /** A window with neither end is the same as no window at all, and must not refuse anybody. */
  it('lets everyone in when both ends are empty', () => {
    expect(
      isWithinEntryWindow({ ...SATURDAY, from: null, until: null }, at('2020-01-01T00:00:00.000Z')),
    ).toBe(true);
  });
});
