import { z } from 'zod';

import { orNull } from './nullable.js';
import { pageQuerySchema, pageSchema, searchTextSchema } from './pagination.js';

/** Add to this as sensitive features arrive: refunds, exports and payout changes (doc 09). */
export const AUDIT_ACTIONS = [
  'MEMBER_ROLE_CHANGED',
  'MEMBER_REMOVED',
  'ACCOUNT_DELETED',
  'MEMBER_LEFT',
  'INVITATION_SENT',
  'INVITATION_RESENT',
  'INVITATION_WITHDRAWN',
  'INVITATION_ACCEPTED',
  'EVENT_PUBLISHED',
  'EVENT_UNPUBLISHED',
  'EVENT_CANCELLED',
  'EVENT_ARCHIVED',
  'EVENT_DUPLICATED',
  'EVENT_FEE_MODE_CHANGED',
  'EVENT_PUBLISH_SCHEDULED',
  'EVENT_PUBLISH_UNSCHEDULED',
  'EVENT_PUBLISH_FAILED',
  'PROMO_CODE_CREATED',
  'PROMO_CODE_CHANGED',
  'PROMO_CODE_DELETED',
  'PROMO_BATCH_GENERATED',
  'PROMO_BATCH_PAUSED',
  'PROMO_BATCH_RESUMED',
  'ORGANIZATION_RENAMED',
  'ORGANIZATION_BRAND_CHANGED',
  'ORGANIZATION_CURRENCY_CHANGED',
  'ORGANIZATION_OFFERS_CHANGED',
  'ORGANIZATION_COUNTRY_CHANGED',
  'ORGANIZATION_TIME_ZONE_CHANGED',
  'ORGANIZATION_CONTACT_CHANGED',
  'VAT_SETTINGS_CHANGED',
  'PAYOUTS_CONNECTED',
  'PAYOUTS_STATUS_CHANGED',
  'PAYOUT_DETAILS_CHANGED',
  'PAYOUT_CHECK_SUBMITTED',
  'PAYOUT_REQUESTED',
  'PAYOUT_CANCELLED',
  'ORDER_REFUNDED',
  'ORDER_REFUND_FAILED',
  'ORDER_CANCELLED',
  'ORDER_BUYER_CHANGED',
  'ORDER_EMAIL_RESENT',
  'ORDER_TICKETS_DOWNLOADED',
  'ORDER_ATTENDEE_CHANGED',
  'ORDER_ATTENDEE_EMAIL_SENT',
  'EVENT_STAFF_ASSIGNED',
  'EVENT_STAFF_REMOVED',
  'GATE_CREATED',
  'GATE_CHANGED',
  'GATE_ARCHIVED',
  'ALLOCATION_CHANGED',
  'REFUND_RUN_STARTED',
  'REFUND_RUN_RETRIED',
  'GUEST_ADDED',
  'GUEST_CHANGED',
  'GUEST_REVOKED',
  'GUESTS_IMPORTED',
  'DATA_EXPORTED',
  'PRICE_CARD_CHANGED',
  'BOOKING_CHANGED',
  // A booking's schedule, a payment recorded, seen or voided (doc 22, P1f; decision 724).
  'BOOKING_MONEY_CHANGED',
  // Organiser terms accepted, on creating the organisation or after a new version (decision 762).
  'ORGANISER_TERMS_ACCEPTED',
] as const;

export const AUDIT_CATEGORIES = [
  'TEAM',
  'EVENTS',
  'PROMOTIONS',
  'ORDERS',
  'SETTINGS',
  'VENUE',
] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number];
export type AuditCategory = (typeof AUDIT_CATEGORIES)[number];

export const AUDIT_CATEGORY_ACTIONS: Record<AuditCategory, readonly AuditAction[]> = {
  TEAM: [
    'MEMBER_ROLE_CHANGED',
    'MEMBER_REMOVED',
    'ACCOUNT_DELETED',
    'MEMBER_LEFT',
    'INVITATION_SENT',
    'INVITATION_RESENT',
    'INVITATION_WITHDRAWN',
    'INVITATION_ACCEPTED',
  ],
  EVENTS: [
    'EVENT_PUBLISHED',
    'EVENT_UNPUBLISHED',
    'EVENT_CANCELLED',
    'EVENT_ARCHIVED',
    'EVENT_DUPLICATED',
    'EVENT_FEE_MODE_CHANGED',
    'EVENT_PUBLISH_SCHEDULED',
    'EVENT_PUBLISH_UNSCHEDULED',
    'EVENT_PUBLISH_FAILED',
    'EVENT_STAFF_ASSIGNED',
    'EVENT_STAFF_REMOVED',
    'GATE_CREATED',
    'GATE_CHANGED',
    'GATE_ARCHIVED',
    'ALLOCATION_CHANGED',
  ],
  PROMOTIONS: [
    'PROMO_CODE_CREATED',
    'PROMO_CODE_CHANGED',
    'PROMO_CODE_DELETED',
    'PROMO_BATCH_GENERATED',
    'PROMO_BATCH_PAUSED',
    'PROMO_BATCH_RESUMED',
  ],
  ORDERS: [
    'ORDER_REFUNDED',
    'ORDER_REFUND_FAILED',
    'ORDER_CANCELLED',
    'ORDER_BUYER_CHANGED',
    'ORDER_EMAIL_RESENT',
    'ORDER_TICKETS_DOWNLOADED',
    'ORDER_ATTENDEE_CHANGED',
    'ORDER_ATTENDEE_EMAIL_SENT',
    'REFUND_RUN_STARTED',
    'REFUND_RUN_RETRIED',
    'GUEST_ADDED',
    'GUEST_CHANGED',
    'GUEST_REVOKED',
    'GUESTS_IMPORTED',
    'DATA_EXPORTED',
  ],
  SETTINGS: [
    'ORGANIZATION_RENAMED',
    'ORGANIZATION_BRAND_CHANGED',
    'ORGANIZATION_CURRENCY_CHANGED',
    'ORGANIZATION_OFFERS_CHANGED',
    'ORGANIZATION_COUNTRY_CHANGED',
    'ORGANIZATION_TIME_ZONE_CHANGED',
    'ORGANIZATION_CONTACT_CHANGED',
    'VAT_SETTINGS_CHANGED',
    'ORGANISER_TERMS_ACCEPTED',
    'PAYOUTS_CONNECTED',
    'PAYOUTS_STATUS_CHANGED',
    'PAYOUT_DETAILS_CHANGED',
    'PAYOUT_CHECK_SUBMITTED',
    'PAYOUT_REQUESTED',
    'PAYOUT_CANCELLED',
  ],
  /**
   * A venue's halls, shifts, price card and terms (decision 674), and its bookings: each step a
   * booking takes, with who took it (decision 696).
   */
  VENUE: ['PRICE_CARD_CHANGED', 'BOOKING_CHANGED', 'BOOKING_MONEY_CHANGED'],
};

/** Short strings only, so a whole record, a token or an answer can never end up in the log. */
export const auditValuesSchema = z.record(z.string(), z.string()).nullable();

export const auditEntrySchema = z.object({
  id: z.uuid(),
  action: z.enum(AUDIT_ACTIONS),
  /** Copied when it happened, so history stays true after someone leaves or changes their name. */
  actorName: z.string(),
  actorEmail: z.string(),
  targetId: z.string(),
  targetLabel: z.string(),
  before: auditValuesSchema,
  after: auditValuesSchema,
  ip: orNull(z.string()),
  at: z.iso.datetime(),
});

export const auditListSchema = pageSchema(auditEntrySchema);

export const listAuditQuerySchema = pageQuerySchema.extend({
  /** Matches who did it, or what it was done to. */
  q: searchTextSchema,
  category: z.enum(AUDIT_CATEGORIES).optional(),
});

export type AuditEntry = z.infer<typeof auditEntrySchema>;
export type AuditList = z.infer<typeof auditListSchema>;
export type ListAuditQuery = z.infer<typeof listAuditQuerySchema>;
