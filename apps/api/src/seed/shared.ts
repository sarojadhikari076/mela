import { DEFAULT_CURRENCY } from '@mela/contracts';
import type { PrismaClient } from '@mela/db';
import { feeScheduleFor } from '@mela/pricing';

export const PASSWORD = 'Admin@123';

export const TIMEZONE = 'Europe/London';

export const USERS = [
  { name: 'Admin', email: 'admin@mela.com', role: 'owner' },
  { name: 'Eve Manager', email: 'manager@mela.com', role: 'event_manager' },
  { name: 'Finn Finance', email: 'finance@mela.com', role: 'finance' },
  { name: 'Dee Door', email: 'door@mela.com', role: 'door_staff' },
] as const;

/** Browser tests name their events with this, so each run can remove what it made. */
export const TEST_SLUG_PREFIX = 'e2e-';

/** The organisation every seeded event, order and role belongs to, and where a test run lands. */
// Riverside keeps the house red, and Lantern Rooms is branded, so switching between them
// shows what a brand colour changes without anyone having to set one first.
export const ORGANIZATION = {
  name: 'Riverside Events',
  slug: 'riverside-events',
  brandColor: 'RED',
  currency: DEFAULT_CURRENCY,
  country: 'GB',
  timeZone: 'Europe/London',
} as const;

/** A second organisation the same owner belongs to, kept empty on purpose. See `organizations.ts`. */
export const SECOND_ORGANIZATION = {
  name: 'Lantern Rooms',
  slug: 'lantern-rooms',
  brandColor: 'TEAL',
  currency: DEFAULT_CURRENCY,
  country: 'GB',
  timeZone: 'Europe/London',
} as const;

export const SEEDED_VAT = { vatNumber: 'GB123456789', vatRateBp: 2000 };

export const SEEDED_STRIPE_ACCOUNT = 'acct_seeded_riverside';

export type Transaction = Parameters<Parameters<PrismaClient['$transaction']>[0]>[0];

/**
 * The fee schedule a seeded order records it was charged on (decision 495): the code's default for
 * its currency, which is what `calculatePrice` was given for it here.
 */
export function recordedSchedule(currency: string) {
  const { percentBp, fixedMinor, capMinor } = feeScheduleFor(currency);

  return { feePercentBp: percentBp, feeFixedMinor: fixedMinor, feeCapMinor: capMinor };
}
