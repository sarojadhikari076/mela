import { z } from 'zod';

import { brandColorSchema } from './branding.js';
import { FEE_MODES, OPTION_GROUP_TYPES } from './catalog.js';
import { SUPPORTED_CURRENCIES } from './currency.js';
import { orNull } from './nullable.js';
import { pageQuerySchema, pageSchema, searchTextSchema, sortQuery } from './pagination.js';
import { singleLine } from './text.js';
import { timeZoneSchema } from './time-zones.js';

export const EVENT_STATUSES = ['DRAFT', 'PUBLISHED', 'CANCELLED', 'ARCHIVED'] as const;

export const EVENT_TYPES = [
  'FESTIVAL',
  'GIG',
  'CONFERENCE',
  'CLUB_NIGHT',
  'THEATRE',
  'SPORT',
  'COMMUNITY',
  'OTHER',
] as const;

export const REFUND_POLICIES = [
  'NO_REFUNDS',
  'UP_TO_7_DAYS',
  'UP_TO_14_DAYS',
  'UP_TO_30_DAYS',
  'CUSTOM',
] as const;

export const REFUND_POLICY_LABELS: Record<(typeof REFUND_POLICIES)[number], string> = {
  NO_REFUNDS: 'No refunds',
  UP_TO_7_DAYS: 'Refunds up to 7 days before',
  UP_TO_14_DAYS: 'Refunds up to 14 days before',
  UP_TO_30_DAYS: 'Refunds up to 30 days before',
  CUSTOM: 'My own policy',
};

export const EVENT_ACTIONS = ['PUBLISH', 'UNPUBLISH', 'CANCEL', 'ARCHIVE'] as const;

export const EVENT_READINESS_CHECKS = [
  'DESCRIPTION',
  'SELLABLE_TICKET',
  'REFUND_POLICY',
  'NOT_ENDED',
  'PAYOUTS',
  'SUMMARY',
  'COVER_IMAGE',
] as const;

export const DEFAULT_TIMEZONE = 'Europe/London';
export const EVENT_NAME_MAX_LENGTH = 150;
export const EVENT_DESCRIPTION_MAX_LENGTH = 5_000;
export const EVENT_SORTS = ['startsAt', 'name', 'status'] as const;
export const EVENT_SUMMARY_MAX_LENGTH = 160;
export const REFUND_DETAILS_MAX_LENGTH = 1_000;
const VENUE_TEXT_MAX_LENGTH = 200;
const MAX_MINIMUM_AGE = 99;

const requiredText = (message: string, maxLength: number) => singleLine(maxLength).min(1, message);

const CUSTOM_REFUND_NEEDS_DETAILS = {
  path: ['refundPolicyDetails'],
  message: 'Describe your refund policy',
};

type HasCustomDetailsArgs = {
  refundPolicy: (typeof REFUND_POLICIES)[number] | null;
  refundPolicyDetails: string;
};

const hasCustomDetails = ({ refundPolicy, refundPolicyDetails }: HasCustomDetailsArgs) =>
  refundPolicy !== 'CUSTOM' || refundPolicyDetails.length > 0;

/** The most a lineup holds: a festival's bill, and not a directory. */
export const LINEUP_MAX = 30;
export const ARTIST_NAME_MAX_LENGTH = 120;

export const lineupEntrySchema = z.strictObject({
  artistId: z.uuid().nullable(),
  name: requiredText('Enter the artist', ARTIST_NAME_MAX_LENGTH),
});

export const eventDetailsSchema = z.strictObject({
  name: requiredText('Enter the event name', EVENT_NAME_MAX_LENGTH),
  eventType: z.enum(EVENT_TYPES).default('OTHER'),
  summary: z
    .string()
    .trim()
    .max(EVENT_SUMMARY_MAX_LENGTH, `Use ${String(EVENT_SUMMARY_MAX_LENGTH)} characters or fewer`)
    .default(''),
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
  timezone: timeZoneSchema,
  /** Null means all ages. A ticket can still ask for more. */
  minimumAge: z.number().int().min(1).max(MAX_MINIMUM_AGE).nullable().default(null),
  /** Null until chosen. Publishing needs one, because buyers must see it before paying. */
  refundPolicy: z.enum(REFUND_POLICIES).nullable().default(null),
  refundPolicyDetails: z.string().trim().max(REFUND_DETAILS_MAX_LENGTH).default(''),
  /** Left out, an edit keeps what's set and a new event passes the fee on (doc 14, decision 056). */
  feeMode: z.enum(FEE_MODES).optional(),
  /**
   * Whether the organiser wants the event listed on Mela's own pages. Off by default: a
   * private event sells through its link and must not appear on the home page. Staff still have
   * to approve it, so this is permission to be considered, not a listing.
   */
  isListed: z.boolean().default(false),
  /**
   * Where Mela lists it, a city it knows (decision 532). Left out, an edit keeps what's set; null
   * takes it out of every city.
   */
  cityId: z.uuid().nullable().optional(),
  /**
   * A shared venue chosen from the search. Null with a city finds or makes the venue named above in
   * that city, so organisers search or create in one field. Left out, an edit keeps what's set.
   */
  venueId: z.uuid().nullable().optional(),
  /** Billing order. An artist chosen from the search has its id; a new one is made by name. */
  lineup: z.array(lineupEntrySchema).max(LINEUP_MAX).optional(),
});

const END_AFTER_START = { path: ['endsAt'], message: 'End the event after it starts' };

/** Times are absolute. The event's timezone only affects how they're shown. */
export const eventInputSchema = eventDetailsSchema
  .extend({ startsAt: z.iso.datetime({ offset: true }), endsAt: z.iso.datetime({ offset: true }) })
  .refine(({ startsAt, endsAt }) => Date.parse(endsAt) > Date.parse(startsAt), END_AFTER_START)
  .refine(hasCustomDetails, CUSTOM_REFUND_NEEDS_DETAILS);

/** The end and every ticket date follow the start, so only this is asked for. */
export const eventDuplicateSchema = z.strictObject({
  name: requiredText('Enter the event name', EVENT_NAME_MAX_LENGTH),
  startsAt: z.iso.datetime({ offset: true }),
});

export const eventScheduleSchema = z.strictObject({ publishAt: z.iso.datetime({ offset: true }) });

export const eventSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  slug: z.string(),
  status: z.enum(EVENT_STATUSES),
  /** Set on a draft that will publish itself. */
  publishAt: z.iso.datetime().nullable(),
  /** When a scheduled publish last found the event wasn't ready, until someone deals with it. */
  publishFailedAt: z.iso.datetime().nullable(),
  eventType: z.enum(EVENT_TYPES),
  summary: z.string(),
  description: z.string(),
  venueName: z.string(),
  venueAddress: z.string(),
  city: z.string(),
  timezone: z.string(),
  minimumAge: z.number().int().nullable(),
  refundPolicy: z.enum(REFUND_POLICIES).nullable(),
  refundPolicyDetails: z.string(),
  feeMode: z.enum(FEE_MODES),
  /** Every price, order and refund on the event is in this one currency (decision 430). */
  currency: z.enum(SUPPORTED_CURRENCIES),
  coverImageUrl: z.url().nullable(),
  logoImageUrl: z.url().nullable(),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  version: z.number().int(),
  /** Whether the organiser has asked to be listed. Nothing is listed without it. */
  isListed: z.boolean(),
  /** Whether Mela lists it on its own pages, once published. Its link works either way. */
  discovery: z.enum(['PENDING', 'APPROVED', 'REJECTED']),
  /** Set when Mela has taken it down, which stops its page and its sales. */
  takedown: z.object({ at: z.iso.datetime(), reason: z.string() }).nullable(),
  cityId: z.uuid().nullable(),
  venueId: z.uuid().nullable(),
  lineup: z.array(z.object({ artistId: z.uuid(), name: z.string() })),
});

export const eventReadinessCheckSchema = z.object({
  check: z.enum(EVENT_READINESS_CHECKS),
  isRequired: z.boolean(),
  isDone: z.boolean(),
});

/** Decided by the API, so the dashboard offers exactly what a request would be allowed to do. */
export const eventReadinessSchema = z.object({
  isReady: z.boolean(),
  checks: z.array(eventReadinessCheckSchema),
  actions: z.array(z.enum(EVENT_ACTIONS)),
});

/**
 * How many events each status holds under the list's search, but not its status, so every tab
 * says what it holds whichever is open. `ALL` is what the list shows with no status chosen, so it
 * leaves archived events out, as the list does.
 */
export const eventCountsSchema = z.object({
  ALL: z.int(),
  DRAFT: z.int(),
  PUBLISHED: z.int(),
  CANCELLED: z.int(),
  ARCHIVED: z.int(),
}) satisfies z.ZodType<Record<EventStatus | 'ALL', number>>;

export const eventListSchema = pageSchema(eventSchema).extend({ counts: eventCountsSchema });

export const listEventsQuerySchema = pageQuerySchema.extend({
  q: searchTextSchema,
  /** Left out, archived events stay out of the way until someone asks for them. */
  status: z.enum(EVENT_STATUSES).optional(),
  ...sortQuery(EVENT_SORTS, 'startsAt', 'asc'),
});

/** Named field by field, so nothing about sales, stock or versions can reach a buyer by accident. */
/** Where a listed event is browsed from: a city Mela knows, named in English and in Nepali. */
export const publicPlaceSchema = z.object({
  slug: z.string(),
  name: z.string(),
  nameNe: z.string(),
});

/** A shared venue or artist, as an event page links to it. */
export const publicNamedLinkSchema = z.object({ slug: z.string(), name: z.string() });

export const publicEventSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  slug: z.string(),
  summary: z.string(),
  description: z.string(),
  venueName: z.string(),
  venueAddress: z.string(),
  city: z.string(),
  timezone: z.string(),
  minimumAge: z.number().int().nullable(),
  refundPolicy: z.enum(REFUND_POLICIES).nullable(),
  refundPolicyDetails: z.string(),
  coverImageUrl: z.url().nullable(),
  logoImageUrl: z.url().nullable(),
  organiserName: z.string(),
  /** The organiser's brand colour, so their page is accented with it. */
  brandColor: brandColorSchema,
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  /** What kind of event, so search engines are told a gig is a MusicEvent. */
  eventType: z.enum(EVENT_TYPES),
  organiserSlug: z.string(),
  place: publicPlaceSchema.nullable(),
  venue: publicNamedLinkSchema.nullable(),
  /** Billing order. */
  lineup: z.array(publicNamedLinkSchema),
});

export const PUBLIC_SALE_STATUSES = ['OPEN', 'ENDED', 'CANCELLED'] as const;
export const PUBLIC_TICKET_STATES = [
  'ON_SALE',
  'NOT_YET',
  'NEXT_RELEASE',
  'PAUSED',
  'SOLD_OUT',
  'ENDED',
] as const;

const publicMoneySchema = z.object({ amountMinor: z.number().int(), currency: z.string() });

export const publicTicketSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string(),
  imageUrl: z.url().nullable(),
  state: z.enum(PUBLIC_TICKET_STATES),
  /** All-in, with the cheapest required options still in stock. */
  price: publicMoneySchema,
  /** A donation ticket, where this is the least a buyer can pay. */
  isMinimum: z.boolean(),
  salesStartsAt: z.iso.datetime().nullable(),
  minimumAge: z.number().int().nullable(),
  minPerOrder: z.number().int(),
  maxPerOrder: z.number().int(),
  /** What's asked when this is bought. A choice says whether it's left, not how many. */
  options: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      description: z.string(),
      type: z.enum(OPTION_GROUP_TYPES),
      isRequired: z.boolean(),
      /** Health-related, so a buyer is told who sees it. */
      isSensitive: z.boolean(),
      choices: z.array(
        z.object({
          id: z.uuid(),
          name: z.string(),
          priceChange: publicMoneySchema,
          isAvailable: z.boolean(),
        }),
      ),
    }),
  ),
});

/** Sold alongside a ticket. No parents means with any ticket. */
export const publicAddOnSchema = publicTicketSchema.extend({
  parentIds: z.array(z.uuid()),
  maxPerParent: z.number().int().nullable(),
});

/**
 * One event in the public list, however many dates it has (decision 525). `fromPrice` is all-in,
 * worked out on the server for the cheapest ticket on sale, and may be a minute behind the event's
 * own page, where prices are always live. Null when nothing is on sale or it isn't priced yet.
 * `fromPaidPrice` is set only when `fromPrice` is free and a paid ticket is on sale too, so a card
 * reads "Free · from Rs 1,575" rather than a bare "Free" (decision 788).
 */
export const publicEventCardSchema = publicEventSchema
  .pick({
    id: true,
    name: true,
    slug: true,
    summary: true,
    venueName: true,
    city: true,
    timezone: true,
    coverImageUrl: true,
    organiserName: true,
    startsAt: true,
    endsAt: true,
  })
  .extend({
    category: z.enum(EVENT_TYPES),
    organiserSlug: z.string(),
    place: publicPlaceSchema.nullable(),
    fromPrice: publicMoneySchema.nullable(),
    fromPaidPrice: publicMoneySchema.nullable(),
    /** Staff chose it for the featured shelf, as opposed to its being merely soon. */
    featured: z.boolean(),
    /** When the event itself last changed, for a sitemap's `lastmod`. */
    updatedAt: z.iso.datetime(),
  });

/** A page of cards. `nextCursor` asks for the page after this one, and is null on the last. */
export const publicEventListSchema = z.object({
  items: z.array(publicEventCardSchema),
  nextCursor: orNull(z.string()),
});

/** Advisory, because the hold decides the truth. Never includes how many are left. */
export const publicAvailabilitySchema = z.object({
  saleStatus: z.enum(PUBLIC_SALE_STATUSES),
  fromPrice: publicMoneySchema.nullable(),
  categories: z.array(
    z.object({ id: z.uuid(), name: z.string(), tickets: z.array(publicTicketSchema) }),
  ),
  addOns: z.array(publicAddOnSchema),
});

export type EventType = (typeof EVENT_TYPES)[number];
export type RefundPolicy = (typeof REFUND_POLICIES)[number];
export type EventAction = (typeof EVENT_ACTIONS)[number];
export type EventReadinessCheck = (typeof EVENT_READINESS_CHECKS)[number];

/** How each step of the publish checklist reads, in the dashboard and in emails. */
export const READINESS_LABELS: Record<EventReadinessCheck, string> = {
  DESCRIPTION: 'Describe your event',
  SELLABLE_TICKET: 'Put a ticket on sale',
  REFUND_POLICY: 'Choose a refund policy',
  NOT_ENDED: 'Set a date in the future',
  PAYOUTS: 'Connect Stripe to get paid',
  SUMMARY: 'Add a one-line summary',
  COVER_IMAGE: 'Add a cover image',
};
export type EventReadiness = z.infer<typeof eventReadinessSchema>;
export type EventScheduleInput = z.infer<typeof eventScheduleSchema>;
export type EventDuplicateInput = z.infer<typeof eventDuplicateSchema>;
export type EventInput = z.infer<typeof eventInputSchema>;
export type LineupEntry = z.infer<typeof lineupEntrySchema>;
export type EventView = z.infer<typeof eventSchema>;
export type EventList = z.infer<typeof eventListSchema>;
export type EventStatus = (typeof EVENT_STATUSES)[number];
export type EventCounts = z.infer<typeof eventCountsSchema>;
export type PublicEvent = z.infer<typeof publicEventSchema>;
export type PublicEventCard = z.infer<typeof publicEventCardSchema>;
export type PublicEventList = z.infer<typeof publicEventListSchema>;
export type PublicTicket = z.infer<typeof publicTicketSchema>;
export type PublicAvailability = z.infer<typeof publicAvailabilitySchema>;
export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;
export type PublicAddOn = z.infer<typeof publicAddOnSchema>;
