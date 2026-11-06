import type { PrismaClient } from '@ticketpulse/db';

export const PASSWORD = 'Admin@123';

export const TIMEZONE = 'Europe/London';

export const USERS = [
  { name: 'Admin', email: 'admin@ticketpulse.com', role: 'owner' },
  { name: 'Eve Manager', email: 'manager@ticketpulse.com', role: 'event_manager' },
  { name: 'Finn Finance', email: 'finance@ticketpulse.com', role: 'finance' },
  { name: 'Dee Door', email: 'door@ticketpulse.com', role: 'door_staff' },
] as const;

/** Browser tests name their events with this, so each run can remove what it made. */
export const TEST_SLUG_PREFIX = 'e2e-';

/** The organisation every seeded event, order and role belongs to, and where a test run lands. */
export const ORGANIZATION = { name: 'Riverside Events', slug: 'riverside-events' };

/** A second organisation the same owner belongs to, kept empty on purpose. See `organizations.ts`. */
export const SECOND_ORGANIZATION = { name: 'Lantern Rooms', slug: 'lantern-rooms' };

export const SEEDED_VAT = { vatNumber: 'GB123456789', vatRateBp: 2000 };

export const SEEDED_STRIPE_ACCOUNT = 'acct_seeded_riverside';

export type Transaction = Parameters<Parameters<PrismaClient['$transaction']>[0]>[0];
