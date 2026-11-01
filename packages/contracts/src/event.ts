import { z } from 'zod';

import { FEE_MODES } from './catalog.js';
import type { OrganizationRole } from './organization.js';

export const EVENT_STATUSES = ['DRAFT', 'PUBLISHED', 'CANCELLED', 'ARCHIVED'] as const;

export const EVENT_EDITOR_ROLES: readonly OrganizationRole[] = ['owner', 'admin', 'event_manager'];

export const DEFAULT_TIMEZONE = 'Europe/London';
export const EVENT_NAME_MAX_LENGTH = 150;
export const EVENT_DESCRIPTION_MAX_LENGTH = 5_000;
export const EVENT_PAGE_SIZE = 50;
const VENUE_TEXT_MAX_LENGTH = 200;

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: value });

    return true;
  } catch {
    return false;
  }
}

const requiredText = (message: string, maxLength: number) =>
  z
    .string()
    .trim()
    .min(1, message)
    .max(maxLength, `Use ${String(maxLength)} characters or fewer`);

export const eventDetailsSchema = z.strictObject({
  name: requiredText('Enter the event name', EVENT_NAME_MAX_LENGTH),
  description: z
    .string()
    .trim()
    .max(
      EVENT_DESCRIPTION_MAX_LENGTH,
      `Use ${String(EVENT_DESCRIPTION_MAX_LENGTH)} characters or fewer`,
    ),
  venueName: requiredText('Enter the venue name', VENUE_TEXT_MAX_LENGTH),
  venueAddress: requiredText('Enter the venue address', VENUE_TEXT_MAX_LENGTH),
  city: requiredText('Enter the city', VENUE_TEXT_MAX_LENGTH),
  timezone: z.string().refine(isTimeZone, 'Choose a timezone'),
});

const END_AFTER_START = { path: ['endsAt'], message: 'End the event after it starts' };

/** Times are absolute. The event's timezone only affects how they're shown. */
export const eventInputSchema = eventDetailsSchema
  .extend({ startsAt: z.iso.datetime({ offset: true }), endsAt: z.iso.datetime({ offset: true }) })
  .refine(({ startsAt, endsAt }) => Date.parse(endsAt) > Date.parse(startsAt), END_AFTER_START);

export const eventSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  slug: z.string(),
  status: z.enum(EVENT_STATUSES),
  description: z.string(),
  venueName: z.string(),
  venueAddress: z.string(),
  city: z.string(),
  timezone: z.string(),
  feeMode: z.enum(FEE_MODES),
  coverImageUrl: z.url().nullable(),
  logoImageUrl: z.url().nullable(),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  version: z.number().int(),
});

export const eventListSchema = z.object({
  items: z.array(eventSchema),
  nextCursor: z.uuid().nullable(),
});

export const listEventsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(EVENT_PAGE_SIZE),
  cursor: z.uuid().optional(),
});

export type EventInput = z.infer<typeof eventInputSchema>;
export type EventView = z.infer<typeof eventSchema>;
export type EventList = z.infer<typeof eventListSchema>;
export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;
