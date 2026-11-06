import { z } from 'zod';

import type { AbilityAction, AbilitySubject } from './ability.js';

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

/**
 * What hearing each topic takes. Whoever may read the thing that changed may hear that it did, so
 * the stream can't tell anyone more than their own routes would: door staff see no sales, so they
 * only hear the door, the event and the reports they work.
 */
export const LIVE_TOPIC_ABILITY: Record<LiveTopic, readonly [AbilityAction, AbilitySubject]> = {
  orders: ['read', 'Order'],
  inventory: ['read', 'Inventory'],
  checkin: ['read', 'Checkin'],
  refunds: ['read', 'Order'],
  events: ['read', 'Event'],
  issues: ['read', 'Issue'],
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
