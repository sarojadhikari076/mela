import { FEATURES, type FeatureMap } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import { readinessFor, type ReadinessFacts } from './readiness.js';

const ALL_ON = Object.fromEntries(FEATURES.map((feature) => [feature, true])) as FeatureMap;

const NEW: ReadinessFacts = {
  offers: 'TICKETS',
  currency: 'GBP',
  role: 'owner',
  features: ALL_ON,
  draftSlug: null,
  hasEvent: false,
  hasTicket: false,
  hasPublished: false,
  hasStripe: false,
  isIdentityApproved: false,
  hasHalls: false,
  hasPrices: false,
  hasTerms: false,
  hasProfile: false,
  hasTeam: false,
  hasTwoStep: false,
  hasBusiness: false,
  hiddenAt: null,
};

const ids = (facts: ReadinessFacts) => readinessFor(facts).steps.map(({ id }) => id);
const stepOf = (facts: ReadinessFacts, id: string) =>
  readinessFor(facts).steps.find((step) => step.id === id);

describe('the steps to a first sale', () => {
  it('lists account, organisation, event, ticket, publish and Stripe for tickets', () => {
    expect(ids(NEW)).toEqual([
      'account',
      'organisation',
      'event',
      'ticket',
      'publish',
      'payments',
      'profile',
      'team',
      'twoStep',
    ]);
    expect(stepOf(NEW, 'payments')).toEqual({
      id: 'payments',
      status: 'todo',
      required: true,
      href: '/settings?tab=payouts',
    });
  });

  it('never says rupee payments are ready while the wallets are off (UX-4)', () => {
    const rupees = {
      ...NEW,
      currency: 'NPR',
      features: { ...ALL_ON, khalti: false, esewa: false },
    };

    expect(stepOf(rupees, 'payments')).toMatchObject({ status: 'comingSoon', required: false });
    // The identity check is asked, and never blocks.
    expect(stepOf(rupees, 'identity')).toMatchObject({ status: 'todo', required: false });
    expect(stepOf({ ...rupees, features: ALL_ON }, 'payments')).toMatchObject({ status: 'done' });
  });

  it('counts a ticket and a publish only when they happened, not when an event exists (UX-5)', () => {
    const drafted = { ...NEW, hasEvent: true, draftSlug: 'riverside' };

    expect(stepOf(drafted, 'ticket')).toMatchObject({
      status: 'todo',
      href: '/events/riverside/tickets',
    });
    expect(stepOf(drafted, 'publish')).toMatchObject({ status: 'todo', href: '/events/riverside' });
    expect(readinessFor(drafted).isHidden).toBe(false);
  });

  it('asks a venue for halls, a price card and terms, and nothing about tickets', () => {
    const venue = { ...NEW, offers: 'VENUE' as const };

    expect(ids(venue)).toEqual([
      'account',
      'organisation',
      'halls',
      'prices',
      'terms',
      'profile',
      'team',
      'twoStep',
    ]);
  });

  it('hides once the required steps are done, the first sale exists, or the member hid it', () => {
    const ready = { ...NEW, hasEvent: true, hasTicket: true, hasPublished: true, hasStripe: true };

    expect(readinessFor(ready).isHidden).toBe(true);
    expect(readinessFor({ ...NEW, hasBusiness: true }).isHidden).toBe(true);
    expect(readinessFor({ ...NEW, hiddenAt: new Date('2026-11-19T10:00:00Z') })).toMatchObject({
      isHidden: true,
      hiddenAt: '2026-11-19T10:00:00.000Z',
    });
    // Two-step is optional here, so it doesn't keep the card up.
    expect(stepOf(ready, 'twoStep')).toMatchObject({ required: false, status: 'todo' });
  });

  it('leaves out what the member’s role can’t do', () => {
    const door = { ...NEW, role: 'door_staff' as const, offers: 'BOTH' as const };

    expect(ids(door)).toEqual(['account', 'organisation']);
  });
});
