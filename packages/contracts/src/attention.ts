import { z } from 'zod';

import { moneySchema } from './catalog.js';
import { issueCountsSchema } from './issues.js';
import { orNull } from './nullable.js';

/** Live conditions an organiser may want to act on, so they clear themselves when resolved. */
export const ATTENTION_KINDS = [
  /** A cancelled event whose buyers haven't all had their money back. */
  'REFUNDS_OWED',
  'PUBLISH_FAILED',
  'SOLD_OUT',
  'LOW_STOCK',
  'SALES_ENDING',
  'PAUSED',
] as const;

export const attentionItemSchema = z.object({
  kind: z.enum(ATTENTION_KINDS),
  eventId: z.uuid(),
  /** Its web address, which the dashboard links to. */
  eventSlug: z.string(),
  eventName: z.string(),
  /** Null when it's about the whole event. */
  ticketTypeId: z.uuid().nullable(),
  ticketName: orNull(z.string()),
  available: z.number().int(),
  salesEndsAt: z.iso.datetime().nullable(),
  /** For refunds owed: how many orders, and how much is still to go back. Null otherwise. */
  orders: z.number().int().nullable(),
  amount: moneySchema.nullable(),
});

/**
 * Everything the dashboard's bell shows, in one reply, because every page's shell asks for it.
 * `issues` is null for a role that doesn't work attendee reports (decision 267).
 */
export const attentionListSchema = z.object({
  items: z.array(attentionItemSchema),
  issues: issueCountsSchema.nullable(),
});

export type AttentionItem = z.infer<typeof attentionItemSchema>;
export type AttentionKind = (typeof ATTENTION_KINDS)[number];
export type AttentionList = z.infer<typeof attentionListSchema>;
