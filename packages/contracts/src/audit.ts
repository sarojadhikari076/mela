import { z } from 'zod';

/** Add to this as sensitive features arrive: refunds, exports and payout changes (doc 09). */
export const AUDIT_ACTIONS = [
  'MEMBER_ROLE_CHANGED',
  'MEMBER_REMOVED',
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
  'VAT_SETTINGS_CHANGED',
  'PAYOUTS_CONNECTED',
  'PAYOUTS_STATUS_CHANGED',
] as const;

export const AUDIT_CATEGORIES = ['TEAM', 'EVENTS', 'PROMOTIONS', 'SETTINGS'] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number];
export type AuditCategory = (typeof AUDIT_CATEGORIES)[number];

export const AUDIT_CATEGORY_ACTIONS: Record<AuditCategory, readonly AuditAction[]> = {
  TEAM: [
    'MEMBER_ROLE_CHANGED',
    'MEMBER_REMOVED',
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
  ],
  PROMOTIONS: ['PROMO_CODE_CREATED', 'PROMO_CODE_CHANGED', 'PROMO_CODE_DELETED'],
  SETTINGS: ['VAT_SETTINGS_CHANGED', 'PAYOUTS_CONNECTED', 'PAYOUTS_STATUS_CHANGED'],
};

export const AUDIT_PAGE_SIZE = 50;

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
  ip: z.string().nullable(),
  at: z.iso.datetime(),
});

export const auditListSchema = z.object({
  items: z.array(auditEntrySchema),
  nextCursor: z.uuid().nullable(),
});

export const listAuditQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(AUDIT_PAGE_SIZE),
  cursor: z.uuid().optional(),
  category: z.enum(AUDIT_CATEGORIES).optional(),
});

export type AuditEntry = z.infer<typeof auditEntrySchema>;
export type AuditList = z.infer<typeof auditListSchema>;
export type ListAuditQuery = z.infer<typeof listAuditQuerySchema>;
