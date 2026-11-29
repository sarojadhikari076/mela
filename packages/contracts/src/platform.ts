import { z } from 'zod';

import { currencyChoiceShape, currencyQuerySchema, moneySchema } from './catalog.js';
import { SUPPORTED_CURRENCIES } from './currency.js';
import { EVENT_STATUSES } from './event.js';
import { readinessSchema } from './health.js';
import { orNull } from './nullable.js';
import { ORDER_STATUSES } from './order-status.js';
import { ORDER_KINDS } from './orders.js';
import { ORGANIZATION_ROLES } from './organization.js';
import { pageQuerySchema, pageSchema, searchTextSchema } from './pagination.js';
import { paymentSummarySchema, PAYOUT_STATUSES } from './payments.js';

/**
 * Mela's own staff. Admins act, and support reads everything and keeps notes, so most of the
 * team can help organisers without being able to suspend one. Doc 14, decision 270.
 */
export const PLATFORM_ROLES = ['ADMIN', 'SUPPORT'] as const;
export const platformRoleSchema = z.enum(PLATFORM_ROLES);

/** How the console and the platform log name each role. */
export const PLATFORM_ROLE_LABELS: Record<(typeof PLATFORM_ROLES)[number], string> = {
  ADMIN: 'Platform admin',
  SUPPORT: 'Support',
};

export const NO_PLATFORM_ACCESS_LABEL = 'No platform access';

export const EVENT_DISCOVERY_STATES = ['PENDING', 'APPROVED', 'REJECTED'] as const;

/** Every action in the platform log. Each is recorded in the same transaction as the change. */
export const PLATFORM_ACTIONS = [
  'ORGANIZATION_SUSPENDED',
  'ORGANIZATION_REINSTATED',
  'ORGANIZATION_NOTE_ADDED',
  'EVENT_DISCOVERY_APPROVED',
  'EVENT_DISCOVERY_REJECTED',
  'EVENT_TAKEN_DOWN',
  'EVENT_RESTORED',
  'USER_DISABLED',
  'USER_ENABLED',
  'USER_SESSIONS_REVOKED',
  'USER_TWO_FACTOR_RESET',
  'USER_PLATFORM_ROLE_CHANGED',
  'QUEUE_FAILURES_RETRIED',
  'ORGANIZER_CHECK_APPROVED',
  'ORGANIZER_CHECK_CHANGES_REQUESTED',
  'ORGANIZER_CHECK_REJECTED',
  'ORGANIZER_ACCOUNT_REVEALED',
  'REFUND_SENT_BY_HAND',
  'REFUND_BY_HAND_FAILED',
  'PAYOUT_APPROVED',
  'PAYOUTS_EXPORTED',
  'PAYOUT_PAID',
  'PAYOUT_FAILED',
  'PAYOUT_CANCELLED_BY_STAFF',
  'DOOR_FEES_PAID',
  'PLATFORM_SETTING_CHANGED',
  'ORGANIZATION_POLICY_CHANGED',
  'ORGANIZATION_FEE_OVERRIDE_ADDED',
  'ORGANIZATION_FEE_OVERRIDE_ENDED',
  'VIEW_AS_ORGANIZER_STARTED',
  'VIEW_AS_ORGANIZER_ENDED',
  'ANNOUNCEMENT_PUBLISHED',
  'ANNOUNCEMENT_ENDED',
  // Discovery's curation (decision 533).
  'DISCOVERY_FEATURED_CHANGED',
  'ARTIST_MERGED',
  'VENUE_MERGED',
  'CITY_ADDED',
  'CITY_CHANGED',
  // The complaints desk (decision 501).
  'COMPLAINT_ASSIGNED',
  'COMPLAINT_REPLIED',
  'COMPLAINT_RESOLVED',
  // Saait dates (decision 676).
  'SAAIT_DATES_ADDED',
  'SAAIT_DATE_REMOVED',
] as const;

export const PLATFORM_TARGETS = [
  'ORGANIZATION',
  'EVENT',
  'USER',
  'SYSTEM',
  'ARTIST',
  'VENUE',
  'CITY',
  'COMPLAINT',
] as const;

const REASON_MIN_LENGTH = 10;
const REASON_MAX_LENGTH = 500;
const NOTE_MAX_LENGTH = 2000;

/** Each serious action says why, for the log and for whoever it happens to. */
const reasonSchema = z
  .string()
  .trim()
  .min(REASON_MIN_LENGTH, `Say why, in at least ${REASON_MIN_LENGTH} characters`)
  .max(REASON_MAX_LENGTH, `Use ${REASON_MAX_LENGTH} characters or fewer`);

export const platformReasonSchema = z.strictObject({ reason: reasonSchema });

/** The same rule for a reason that travels with other fields. */
export const platformReasonTextSchema = reasonSchema;

export const platformNoteInputSchema = z.strictObject({
  body: z
    .string()
    .trim()
    .min(1, 'Write a note')
    .max(NOTE_MAX_LENGTH, `Use ${NOTE_MAX_LENGTH} characters or fewer`),
});

export const discoveryDecisionSchema = z
  .strictObject({
    decision: z.enum(['APPROVED', 'REJECTED']),
    reason: z.string().trim().max(REASON_MAX_LENGTH).optional(),
  })
  .refine(({ decision, reason }) => decision === 'APPROVED' || (reason?.length ?? 0) >= 10, {
    path: ['reason'],
    message: `Say why, in at least ${REASON_MIN_LENGTH} characters`,
  });

/** A change of Mela access, with why, as every other staff action has it (decision 1063). */
export const platformRoleChangeSchema = z.strictObject({
  role: platformRoleSchema.nullable(),
  reason: reasonSchema,
});

const totalsSchema = z.object({
  orders: z.number().int(),
  /** What buyers paid. */
  gross: moneySchema,
  /** Mela's revenue. */
  platformFee: moneySchema,
});

export const platformTrendPointSchema = z.object({
  date: z.iso.date(),
  orders: z.number().int(),
  gross: moneySchema,
  platformFee: moneySchema,
});

export const PLATFORM_ATTENTION_KINDS = [
  'DISCOVERY_PENDING',
  'PAYOUTS_ACTION_NEEDED',
  'URGENT_ISSUES',
  'REFUNDS_FAILED',
  'OUTBOX_BACKLOG',
  'WORKER_STOPPED',
] as const;

/** The console's front page, in one currency at a time (decision 431). */
export const platformOverviewQuerySchema = currencyQuerySchema;

export const platformOverviewSchema = z.object({
  ...currencyChoiceShape,
  counts: z.object({
    organizations: z.number().int(),
    /** With a paid order in the last 30 days. */
    activeOrganizations: z.number().int(),
    suspendedOrganizations: z.number().int(),
    users: z.number().int(),
    newUsers: z.number().int(),
    publishedEvents: z.number().int(),
    upcomingEvents: z.number().int(),
    ticketsIssued: z.number().int(),
  }),
  last30Days: totalsSchema,
  previous30Days: totalsSchema,
  allTime: totalsSchema,
  trend: z.array(platformTrendPointSchema),
  attention: z.array(z.object({ kind: z.enum(PLATFORM_ATTENTION_KINDS), count: z.number().int() })),
  topOrganizations: z.array(
    z.object({ id: z.uuid(), name: z.string(), gross: moneySchema, orders: z.number().int() }),
  ),
});

export const platformOrganizationSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  slug: z.string(),
  createdAt: z.iso.datetime(),
  suspendedAt: z.iso.datetime().nullable(),
  suspendedReason: orNull(z.string()),
  ownerName: orNull(z.string()),
  ownerEmail: orNull(z.string()),
  memberCount: z.number().int(),
  eventCount: z.number().int(),
  publishedEventCount: z.number().int(),
  payouts: z.enum(PAYOUT_STATUSES),
  orders: z.number().int(),
  /** One amount per currency it sells in, most orders first (decision 431). */
  gross: z.array(moneySchema),
  platformFee: z.array(moneySchema),
});

export const PLATFORM_ORGANIZATION_FILTERS = ['active', 'suspended'] as const;

export const listPlatformOrganizationsQuerySchema = pageQuerySchema.extend({
  q: searchTextSchema,
  status: z.enum(PLATFORM_ORGANIZATION_FILTERS).optional(),
});

export const platformAuditEntrySchema = z.object({
  id: z.uuid(),
  action: z.enum(PLATFORM_ACTIONS),
  actorName: z.string(),
  actorEmail: z.string(),
  targetType: z.enum(PLATFORM_TARGETS),
  targetId: z.string(),
  targetLabel: z.string(),
  reason: orNull(z.string()),
  details: z.record(z.string(), z.string()).nullable(),
  createdAt: z.iso.datetime(),
});

export const platformNoteSchema = z.object({
  id: z.uuid(),
  authorName: z.string(),
  body: z.string(),
  createdAt: z.iso.datetime(),
});

export const platformEventSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  slug: z.string(),
  status: z.enum(EVENT_STATUSES),
  discovery: z.enum(EVENT_DISCOVERY_STATES),
  takenDownAt: z.iso.datetime().nullable(),
  takedownReason: orNull(z.string()),
  organizationId: z.uuid(),
  organizationName: z.string(),
  venueName: z.string(),
  city: z.string(),
  startsAt: z.iso.datetime(),
  createdAt: z.iso.datetime(),
  orders: z.number().int(),
  gross: moneySchema,
});

export const platformOrganizationDetailSchema = z.object({
  organization: platformOrganizationSchema.extend({
    vatNumber: orNull(z.string()),
    /** What its new events sell in (decision 433). */
    currency: z.enum(SUPPORTED_CURRENCIES),
  }),
  members: z.array(
    z.object({
      userId: z.uuid(),
      name: z.string(),
      email: z.string(),
      role: z.enum(ORGANIZATION_ROLES),
      joinedAt: z.iso.datetime(),
      twoFactorEnabled: z.boolean(),
    }),
  ),
  events: z.array(platformEventSchema),
  notes: z.array(platformNoteSchema),
  history: z.array(platformAuditEntrySchema),
});

export const listPlatformEventsQuerySchema = pageQuerySchema.extend({
  q: searchTextSchema,
  discovery: z.enum(EVENT_DISCOVERY_STATES).optional(),
  status: z.enum(EVENT_STATUSES).optional(),
  organizationId: z.uuid().optional(),
  takenDown: z.enum(['yes']).optional(),
  /** Whether the organiser asked to be listed. The review queue asks for `yes`. */
  listed: z.enum(['yes', 'no']).optional(),
});

/** The providers an account has joined, beside the address or mobile everyone signs in with. */
export const SIGN_IN_METHODS = ['google', 'apple'] as const;

export const platformUserSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.string(),
  createdAt: z.iso.datetime(),
  platformRole: platformRoleSchema.nullable(),
  disabledAt: z.iso.datetime().nullable(),
  disabledReason: orNull(z.string()),
  twoFactorEnabled: z.boolean(),
  signInMethods: z.array(z.enum(SIGN_IN_METHODS)),
  organizations: z.number().int(),
  /** The newest session's start, so roughly when they last signed in. */
  lastSignInAt: z.iso.datetime().nullable(),
});

export const PLATFORM_USER_FILTERS = ['staff', 'disabled', 'no-organization'] as const;

export const listPlatformUsersQuerySchema = pageQuerySchema.extend({
  q: searchTextSchema,
  filter: z.enum(PLATFORM_USER_FILTERS).optional(),
});

export const platformUserDetailSchema = z.object({
  user: platformUserSchema,
  activeSessions: z.number().int(),
  memberships: z.array(
    z.object({
      organizationId: z.uuid(),
      organizationName: z.string(),
      role: z.enum(ORGANIZATION_ROLES),
      joinedAt: z.iso.datetime(),
    }),
  ),
  history: z.array(platformAuditEntrySchema),
});

export const platformOrderSchema = z.object({
  id: z.uuid(),
  code: z.string(),
  status: z.enum(ORDER_STATUSES),
  kind: z.enum(ORDER_KINDS),
  buyerName: z.string(),
  buyerEmail: z.string(),
  total: moneySchema,
  platformFee: moneySchema,
  itemCount: z.number().int(),
  organizationId: z.uuid(),
  organizationName: z.string(),
  eventId: z.uuid(),
  eventName: z.string(),
  eventSlug: z.string(),
  paidAt: z.iso.datetime(),
  /** Null for a free order, which no provider took. */
  payment: orNull(paymentSummarySchema),
});

export const listPlatformOrdersQuerySchema = pageQuerySchema.extend({
  q: searchTextSchema,
  status: z.enum(ORDER_STATUSES).optional(),
});

export const PLATFORM_AUDIT_FILTERS = ['ORGANIZATION', 'EVENT', 'USER', 'SYSTEM'] as const;

export const listPlatformAuditQuerySchema = pageQuerySchema.extend({
  q: searchTextSchema,
  target: z.enum(PLATFORM_AUDIT_FILTERS).optional(),
});

export const platformQueueSchema = z.object({
  name: z.string(),
  waiting: z.number().int(),
  active: z.number().int(),
  delayed: z.number().int(),
  failed: z.number().int(),
  completed: z.number().int(),
  /** Jobs that run on a timer, such as reconciliation. */
  repeatable: z.array(z.object({ name: z.string(), every: z.string() })),
});

export const platformSystemSchema = z.object({
  readiness: readinessSchema,
  environment: z.object({
    release: z.string(),
    nodeVersion: z.string(),
    nodeEnv: z.string(),
    uptimeSeconds: z.number().int(),
    stripe: z.enum(['test', 'live', 'off']),
    email: z.enum(['mailpit', 'resend']),
    twoFactorRequired: z.boolean(),
    rateLimits: z.boolean(),
    googleSignIn: z.boolean(),
    appleSignIn: z.boolean(),
  }),
  database: z.object({
    sizeBytes: z.number(),
    migrations: z.number().int(),
    latestMigration: orNull(z.string()),
  }),
  outbox: z.object({
    pending: z.number().int(),
    oldestPendingAt: z.iso.datetime().nullable(),
  }),
  queues: z.array(platformQueueSchema),
  recentFailures: z.array(
    z.object({
      queue: z.string(),
      id: z.string(),
      name: z.string(),
      reason: z.string(),
      attempts: z.number().int(),
      failedAt: z.iso.datetime().nullable(),
    }),
  ),
});

export const platformRetrySchema = z.object({ retried: z.number().int() });

/** How long staff may view an organisation's dashboard at a time (decision 499). */
export const VIEW_AS_ORGANIZER_MINUTES = 30;

export const platformViewStartedSchema = z.object({ expiresAt: z.iso.datetime() });

export type PlatformViewStarted = z.infer<typeof platformViewStartedSchema>;

export const platformOrganizationListSchema = pageSchema(platformOrganizationSchema);
export const platformEventListSchema = pageSchema(platformEventSchema);
export const platformUserListSchema = pageSchema(platformUserSchema);
export const platformOrderListSchema = pageSchema(platformOrderSchema);
export const platformAuditListSchema = pageSchema(platformAuditEntrySchema);

export type PlatformRole = (typeof PLATFORM_ROLES)[number];
export type PlatformAction = (typeof PLATFORM_ACTIONS)[number];
export type PlatformTarget = (typeof PLATFORM_TARGETS)[number];
export type EventDiscovery = (typeof EVENT_DISCOVERY_STATES)[number];
export type PlatformAttentionKind = (typeof PLATFORM_ATTENTION_KINDS)[number];
export type PlatformOverview = z.infer<typeof platformOverviewSchema>;
export type PlatformOverviewQuery = z.infer<typeof platformOverviewQuerySchema>;
export type PlatformOrganization = z.infer<typeof platformOrganizationSchema>;
export type PlatformOrganizationDetail = z.infer<typeof platformOrganizationDetailSchema>;
export type PlatformOrganizationList = z.infer<typeof platformOrganizationListSchema>;
export type ListPlatformOrganizationsQuery = z.infer<typeof listPlatformOrganizationsQuerySchema>;
export type PlatformEvent = z.infer<typeof platformEventSchema>;
export type PlatformEventList = z.infer<typeof platformEventListSchema>;
export type ListPlatformEventsQuery = z.infer<typeof listPlatformEventsQuerySchema>;
export type PlatformUser = z.infer<typeof platformUserSchema>;
export type PlatformUserDetail = z.infer<typeof platformUserDetailSchema>;
export type PlatformUserList = z.infer<typeof platformUserListSchema>;
export type ListPlatformUsersQuery = z.infer<typeof listPlatformUsersQuerySchema>;
export type PlatformOrder = z.infer<typeof platformOrderSchema>;
export type PlatformOrderList = z.infer<typeof platformOrderListSchema>;
export type ListPlatformOrdersQuery = z.infer<typeof listPlatformOrdersQuerySchema>;
export type PlatformAuditEntry = z.infer<typeof platformAuditEntrySchema>;
export type PlatformAuditList = z.infer<typeof platformAuditListSchema>;
export type ListPlatformAuditQuery = z.infer<typeof listPlatformAuditQuerySchema>;
export type PlatformNote = z.infer<typeof platformNoteSchema>;
export type PlatformSystem = z.infer<typeof platformSystemSchema>;
export type PlatformQueue = z.infer<typeof platformQueueSchema>;
export type DiscoveryDecision = z.infer<typeof discoveryDecisionSchema>;
export type PlatformReason = z.infer<typeof platformReasonSchema>;
export type PlatformNoteInput = z.infer<typeof platformNoteInputSchema>;
export type PlatformRoleChange = z.infer<typeof platformRoleChangeSchema>;
