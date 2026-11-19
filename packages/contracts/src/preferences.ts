import { z } from 'zod';

import type { ProductLine } from './offers.js';
import type { OrganizationRole } from './organization.js';

/** Where the dashboard opens once someone signs in (decision 845). */
export const START_PAGES = ['HOME', 'EVENTS', 'CALENDAR', 'BOOKINGS'] as const;

export type StartPage = (typeof START_PAGES)[number];

export const START_PAGE_HREFS: Record<StartPage, string> = {
  HOME: '/',
  EVENTS: '/events',
  CALENDAR: '/venue/calendar',
  BOOKINGS: '/venue/bookings',
};

/** The product line a start page belongs to, so nobody is offered a page they don't have. */
export const START_PAGE_LINES: Record<StartPage, ProductLine | null> = {
  HOME: null,
  EVENTS: 'tickets',
  CALENDAR: 'venue',
  BOOKINGS: 'venue',
};

/**
 * The emails to the team a person can switch off for themselves (decision 846). A payout that
 * failed or was cancelled, a change to the payout account or identity check, a change to their
 * own place on a team and every sign-in alert are always sent, so they are not here.
 */
export const NOTIFICATION_KINDS = [
  'URGENT_ISSUE',
  'PUBLISH_FAILED',
  'REFUNDS_OWED',
  'PAYOUT_SENT',
] as const;

export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

/** Who is sent each one: the roles that can act on it. The worker and the page both read this. */
export const NOTIFICATION_RECIPIENTS: Record<NotificationKind, readonly OrganizationRole[]> = {
  // Decision 268: the people who run events, because safety can't wait for the inbox.
  URGENT_ISSUE: ['owner', 'admin', 'event_manager'],
  PUBLISH_FAILED: ['owner', 'admin', 'event_manager'],
  // Decision 199: the roles that can move money, because only they can press Refund everyone.
  REFUNDS_OWED: ['owner', 'admin', 'finance'],
  PAYOUT_SENT: ['owner', 'finance'],
};

const emailsSchema = z.object({
  URGENT_ISSUE: z.boolean(),
  PUBLISH_FAILED: z.boolean(),
  REFUNDS_OWED: z.boolean(),
  PAYOUT_SENT: z.boolean(),
});

/** A person's own choices, apart from any organisation's (decision 845). */
export const preferencesSchema = z.object({
  startPage: z.enum(START_PAGES),
  /** Whether each email that can be switched off is on: true until they turn it off. */
  emails: emailsSchema,
});

/** One choice at a time, as each switch saves itself. */
export const updatePreferencesSchema = z
  .strictObject({
    startPage: z.enum(START_PAGES).optional(),
    emails: emailsSchema.partial().strict().optional(),
  })
  .refine(({ startPage, emails }) => startPage !== undefined || emails !== undefined, {
    message: 'Nothing to change',
  });

export type Preferences = z.infer<typeof preferencesSchema>;
export type UpdatePreferences = z.infer<typeof updatePreferencesSchema>;
