import { z } from 'zod';

import { CHECKIN_ROLES } from './checkin.js';
import { ISSUE_ROLES } from './issues.js';
import { ORDER_READER_ROLES } from './orders.js';
import { ORGANIZATION_ROLES, type OrganizationRole } from './organization.js';

/**
 * What changed, never the change itself. A screen that hears one asks the API again through its
 * usual route, so the live stream can't show anyone more than that route would. See doc 14.
 */
export const LIVE_TOPICS = [
  'orders',
  'inventory',
  'checkin',
  'refunds',
  'events',
  'issues',
] as const;

export type LiveTopic = (typeof LIVE_TOPICS)[number];

/** Who hears each topic. Door staff see no sales, so they only hear the door and the event. */
export const LIVE_TOPIC_ROLES: Record<LiveTopic, readonly OrganizationRole[]> = {
  orders: ORDER_READER_ROLES,
  inventory: ['owner', 'admin', 'event_manager', 'finance'],
  checkin: CHECKIN_ROLES,
  refunds: ORDER_READER_ROLES,
  events: ORGANIZATION_ROLES,
  issues: ISSUE_ROLES,
};

export const liveSignalSchema = z.object({
  topic: z.enum(LIVE_TOPICS),
  /** Null for something that belongs to the organisation, not one event. */
  eventId: z.uuid().nullable(),
});

export type LiveSignal = z.infer<typeof liveSignalSchema>;

/** The stream's event names. `ready` is sent first, so a reconnecting screen knows to catch up. */
export const LIVE_EVENT_READY = 'ready';
export const LIVE_EVENT_SIGNAL = 'signal';
