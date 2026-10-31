import { describe, expect, it } from 'vitest';

import {
  createsReleaseCycle,
  resolveSalesStates,
  type SalesEvent,
  type SalesTicket,
} from './sales-state.js';

const NOW = new Date('2027-01-15T12:00:00.000Z');
const PAST = new Date('2027-01-01T12:00:00.000Z');
const FUTURE = new Date('2027-02-01T12:00:00.000Z');

const publishedEvent: SalesEvent = {
  status: 'PUBLISHED',
  endsAt: new Date('2027-07-04T21:00:00.000Z'),
};

const ticket = (change: Partial<SalesTicket> = {}): SalesTicket => ({
  id: 'ticket',
  status: 'ACTIVE',
  salesStartsAt: null,
  salesEndsAt: null,
  releaseAfterId: null,
  available: 10,
  ...change,
});

const stateOf = (change: Partial<SalesTicket> = {}, event = publishedEvent) =>
  resolveSalesStates([ticket(change)], event, NOW).get('ticket');

describe('resolveSalesStates', () => {
  it('is on sale with no dates, on a published event with stock', () => {
    expect(stateOf()).toBe('ON_SALE');
  });

  it("follows the organiser's intent before anything else", () => {
    expect(stateOf({ status: 'DRAFT', available: 0 })).toBe('DRAFT');
    expect(stateOf({ status: 'PAUSED', salesEndsAt: PAST })).toBe('PAUSED');
    expect(stateOf({ status: 'ARCHIVED' })).toBe('ARCHIVED');
  });

  it('respects the sales window, inclusive of the start and exclusive of the end', () => {
    expect(stateOf({ salesStartsAt: FUTURE })).toBe('SCHEDULED');
    expect(stateOf({ salesStartsAt: NOW })).toBe('ON_SALE');
    expect(stateOf({ salesStartsAt: PAST, salesEndsAt: FUTURE })).toBe('ON_SALE');
    expect(stateOf({ salesEndsAt: NOW })).toBe('ENDED');
    expect(stateOf({ salesEndsAt: PAST })).toBe('ENDED');
  });

  it('never sells after the event has ended', () => {
    expect(stateOf({}, { ...publishedEvent, endsAt: PAST })).toBe('ENDED');
  });

  it('is sold out once nothing is available, even inside its window', () => {
    expect(stateOf({ available: 0 })).toBe('SOLD_OUT');
    expect(stateOf({ available: 0, salesStartsAt: PAST })).toBe('SOLD_OUT');
  });

  it("ends before it sells out, because more stock wouldn't reopen it", () => {
    expect(stateOf({ available: 0, salesEndsAt: PAST })).toBe('ENDED');
  });

  it('is ready, not on sale, while the event is a draft', () => {
    expect(stateOf({}, { ...publishedEvent, status: 'DRAFT' })).toBe('READY');
    expect(stateOf({ salesStartsAt: FUTURE }, { ...publishedEvent, status: 'DRAFT' })).toBe(
      'SCHEDULED',
    );
  });

  it('stops selling when the event is cancelled or archived', () => {
    expect(stateOf({}, { ...publishedEvent, status: 'CANCELLED' })).toBe('ENDED');
    expect(stateOf({}, { ...publishedEvent, status: 'ARCHIVED' })).toBe('ENDED');
  });

  describe('releases', () => {
    const states = (first: Partial<SalesTicket>, second: Partial<SalesTicket> = {}) =>
      resolveSalesStates(
        [
          ticket({ id: 'early', ...first }),
          ticket({ id: 'standard', releaseAfterId: 'early', ...second }),
        ],
        publishedEvent,
        NOW,
      ).get('standard');

    it('waits while the earlier release is selling', () => {
      expect(states({})).toBe('WAITING_FOR_RELEASE');
    });

    it('opens when the earlier release sells out, ends or is archived', () => {
      expect(states({ available: 0 })).toBe('ON_SALE');
      expect(states({ salesEndsAt: PAST })).toBe('ON_SALE');
      expect(states({ status: 'ARCHIVED' })).toBe('ON_SALE');
    });

    it('keeps waiting while the earlier release is only paused', () => {
      expect(states({ status: 'PAUSED' })).toBe('WAITING_FOR_RELEASE');
    });

    it('opens a chain one link at a time', () => {
      const result = resolveSalesStates(
        [
          ticket({ id: 'first', available: 0 }),
          ticket({ id: 'second', releaseAfterId: 'first', available: 0 }),
          ticket({ id: 'third', releaseAfterId: 'second' }),
          ticket({ id: 'fourth', releaseAfterId: 'third' }),
        ],
        publishedEvent,
        NOW,
      );

      expect(result.get('third')).toBe('ON_SALE');
      expect(result.get('fourth')).toBe('WAITING_FOR_RELEASE');
    });

    it("doesn't hang on a cycle, even though writes refuse them", () => {
      const result = resolveSalesStates(
        [ticket({ id: 'a', releaseAfterId: 'b' }), ticket({ id: 'b', releaseAfterId: 'a' })],
        publishedEvent,
        NOW,
      );

      expect(result.get('a')).toBe('WAITING_FOR_RELEASE');
    });

    it('treats a release pointing at a missing ticket as open', () => {
      expect(stateOf({ releaseAfterId: 'gone' })).toBe('ON_SALE');
    });
  });
});

describe('createsReleaseCycle', () => {
  const chain = new Map([
    ['a', null],
    ['b', 'a'],
    ['c', 'b'],
  ]);

  it('allows a new link', () => {
    expect(createsReleaseCycle('d', 'c', chain)).toBe(false);
  });

  it('refuses a ticket released after itself', () => {
    expect(createsReleaseCycle('a', 'a', chain)).toBe(true);
  });

  it('refuses a link that closes a loop further along', () => {
    expect(createsReleaseCycle('a', 'c', chain)).toBe(true);
  });
});
