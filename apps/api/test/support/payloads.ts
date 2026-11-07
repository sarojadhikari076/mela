import type {
  checkoutDetailsSchema,
  eventInputSchema,
  ticketTypeInputSchema,
} from '@ticketpulse/contracts';
import type { z } from 'zod';

/**
 * Doc 18's Phase 5, item 2. The request bodies every integration test needs and no test is about.
 *
 * **Why these three were worth sharing.** The ticket-type body has 22 required fields, most of
 * them `null`, because the schema makes a nullable field explicit rather than optional — on
 * purpose, so the dashboard cannot quietly forget one. That is right for the product and
 * miserable for a test: 22 files each carried the same 14 lines of `null`, and a test about
 * `maxPerOrder` had the other 21 fields standing in front of it. jscpd counted 131 of this
 * repository's 205 clones in this folder. The event body and the buyer body repeat for the same
 * reason.
 *
 * **Why they are typed from the contracts.** Each factory returns the schema's own *input* type,
 * so a field the schema renames or adds breaks the build here, once, instead of becoming a 400 in
 * 22 files that nobody reads back to the schema. `z.input` and not `z.infer`, because a schema's
 * defaults are optional on the way in and present on the way out, and a test sends the way in.
 *
 * **What the bases are.** The dull case, and only that, so the override list at a call site is
 * the test's own subject. Two deliberate absences:
 *
 * - `refundPolicy` is unset, because the schema's default is `null` and that is a real draft's
 *   state. Publishing requires one, and the tests that prove it need an event without it; a test
 *   that wants a publishable event passes the policy and says so.
 * - the dates are far enough ahead that the sixteen-minute and eight-day clock jumps in
 *   `holds.test.ts`, `refunds.test.ts` and `scheduled-publish.test.ts` never reach them.
 */
export type EventPayload = z.input<typeof eventInputSchema>;
export type TicketTypePayload = z.input<typeof ticketTypeInputSchema>;
export type BuyerPayload = z.input<typeof checkoutDetailsSchema>;

export const EVENT_STARTS_AT = '2030-07-02T15:00:00.000Z';
export const EVENT_ENDS_AT = '2030-07-04T22:00:00.000Z';

/** A valid event, in draft: it has no refund policy, so it cannot be published yet. */
export const eventPayload = (change: Partial<EventPayload> = {}): EventPayload => ({
  name: 'Riverside Festival',
  description: 'Three days by the river.',
  venueName: 'Riverside Park',
  venueAddress: '1 River Road',
  city: 'Bristol',
  timezone: 'Europe/London',
  startsAt: EVENT_STARTS_AT,
  endsAt: EVENT_ENDS_AT,
  ...change,
});

/**
 * A £20 admission ticket with a hundred of its own, on sale now, with no options and no limits.
 *
 * `categoryId` is positional because it is never a choice: a ticket type belongs to a category and
 * the id only exists at run time. So everything in the object that follows is the test's subject.
 */
export const ticketTypePayload = (
  categoryId: string,
  change: Partial<TicketTypePayload> = {},
): TicketTypePayload => ({
  categoryId,
  name: 'Weekend Pass',
  description: '',
  itemType: 'ADMISSION',
  saleMode: 'STANDALONE',
  visibility: 'PUBLIC',
  kind: 'PAID',
  priceMinor: 2000,
  currency: 'GBP',
  ownCapacity: 100,
  poolIds: [],
  salesStartsAt: null,
  salesEndsAt: null,
  validFrom: null,
  validUntil: null,
  releaseAfterId: null,
  minPerOrder: 1,
  maxPerOrder: 10,
  maxPerParent: null,
  minimumAge: null,
  parentIds: [],
  optionGroupIds: [],
  imageId: null,
  ...change,
});

/** A UK buyer with nothing to answer and nobody else to name. */
export const buyerPayload = (change: Partial<BuyerPayload> = {}): BuyerPayload => ({
  firstName: 'Ada',
  lastName: 'Byron',
  email: 'ada@example.com',
  phone: '07700 900123',
  addressLine1: '1 Clifton Road',
  addressLine2: '',
  city: 'Bristol',
  postcode: 'BS1 5TR',
  country: 'GB',
  ageConfirmed: false,
  answers: [],
  attendees: [],
  ...change,
});
