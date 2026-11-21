import { z } from 'zod';

import { LANGUAGES } from './languages.js';
import { orNull } from './nullable.js';
import { organizationRoleSchema } from './organization.js';
import { pageQuerySchema, pageSchema, searchTextSchema, sortQuery } from './pagination.js';
import { phoneSchema } from './phone.js';
import { emailInput, singleLine } from './text.js';

/**
 * Attendee reports about one event: lost and found, safety and other problems. See doc 06,
 * "Issues", and doc 14, decisions 264 to 269.
 */
export const ISSUE_KINDS = [
  'LOST_ITEM',
  'FOUND_ITEM',
  'SAFETY',
  'ACCESSIBILITY',
  'TICKETS_ENTRY',
  'FACILITIES',
  'OTHER',
] as const;
export const ISSUE_STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const;
export const ISSUE_PRIORITIES = ['NORMAL', 'URGENT'] as const;
export const ISSUE_SOURCES = ['BUYER', 'PUBLIC', 'STAFF'] as const;
export const ISSUE_AUTHOR_TYPES = ['REPORTER', 'STAFF', 'SYSTEM'] as const;
/** What a list shows when nobody picks a status: everything still to deal with. */
export const ISSUE_STATUS_FILTERS = ['ACTIVE', ...ISSUE_STATUSES, 'ALL'] as const;

/** The organiser's choices, in the order a person would think of them. */
export const ISSUE_KIND_LABELS: Record<IssueKind, string> = {
  LOST_ITEM: 'Lost something',
  FOUND_ITEM: 'Found something',
  SAFETY: 'Safety concern',
  ACCESSIBILITY: 'Accessibility',
  TICKETS_ENTRY: 'Tickets or entry',
  FACILITIES: 'Toilets, water or facilities',
  OTHER: 'Something else',
};

export const ISSUE_STATUS_LABELS: Record<IssueStatus, string> = {
  OPEN: 'Open',
  IN_PROGRESS: 'In progress',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
};

/** A kind that describes an item, so the form asks what it was. */
export const ITEM_KINDS: readonly IssueKind[] = ['LOST_ITEM', 'FOUND_ITEM'];

/** Doc 14, decision 268: safety can't wait for the inbox. */
export const URGENT_KINDS: readonly IssueKind[] = ['SAFETY'];

/** Reports open on a published event, and for this long after it ends (decision 265). */
export const ISSUE_REPORTING_DAYS_AFTER = 30;

export const ISSUE_SUMMARY_MAX = 120;
export const ISSUE_TEXT_MAX = 4000;
export const ISSUE_SHORT_MAX = 200;
export const ISSUE_NAME_MAX = 100;

/**
 * A report written as one "What happened?" (decision 870), split as the team's list needs it: the
 * first line as its summary, cut at a word with an ellipsis past 120 characters, and the whole
 * text as its details unless the summary already is all of it.
 */
export function splitReport(text: string): { summary: string; details: string } {
  const whole = text.trim();
  const [firstLine = ''] = whole.split(/\r?\n/);
  const line = firstLine.trim();

  if (line.length <= ISSUE_SUMMARY_MAX) {
    return { summary: line, details: line === whole ? '' : whole };
  }

  const cut = line.slice(0, ISSUE_SUMMARY_MAX - 1);
  const atWord = cut.slice(0, Math.max(cut.lastIndexOf(' '), 1)).trimEnd();

  return { summary: `${atWord}…`, details: whole };
}

const REFERENCE_PATTERN = /^IR-[A-HJ-NP-Z2-9]{6}$/;

export const issueReferenceSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(REFERENCE_PATTERN, 'Enter a reference like IR-7KQ2M9');

const summary = z
  .string()
  .trim()
  .min(1, 'Say in a few words what happened')
  .max(ISSUE_SUMMARY_MAX, `Use ${String(ISSUE_SUMMARY_MAX)} characters or fewer`);
const longText = z
  .string()
  .trim()
  .max(ISSUE_TEXT_MAX, `Use ${String(ISSUE_TEXT_MAX)} characters or fewer`);
const shortText = z
  .string()
  .trim()
  .max(ISSUE_SHORT_MAX, `Use ${String(ISSUE_SHORT_MAX)} characters or fewer`);
const messageBody = z
  .string()
  .trim()
  .min(1, 'Write a message')
  .max(ISSUE_TEXT_MAX, `Use ${String(ISSUE_TEXT_MAX)} characters or fewer`);

/** What anyone can send from the event page, or from their tickets with the order's token. */
export const reportIssueSchema = z.strictObject({
  kind: z.enum(ISSUE_KINDS, 'Choose what this is about'),
  summary,
  details: longText.default(''),
  item: shortText.default(''),
  location: shortText.default(''),
  /** In their own words, such as "around 9pm on Saturday". */
  when: shortText.default(''),
  name: singleLine(ISSUE_NAME_MAX).min(1, 'Enter your name'),
  email: emailInput('Enter an email address, like you@example.com'),
  phone: z.union([z.literal(''), phoneSchema]).default(''),
  /** The page's, which every email about the report is written in (decision 441). */
  language: z.enum(LANGUAGES).optional(),
  /** With x-order-token, links the report to the reporter's order. */
  orderCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^M[LE]-[A-Z2-9]{6}$/)
    .optional(),
  /** Hidden from people. A bot that fills every field fills this too (decision 265). */
  website: z.string().max(200).default(''),
});

/** Something the team logs itself, such as an item handed in at the information point. */
export const logIssueSchema = z.strictObject({
  kind: z.enum(ISSUE_KINDS, 'Choose what this is about'),
  summary,
  details: longText.default(''),
  item: shortText.default(''),
  location: shortText.default(''),
});

export const issueMessageInputSchema = z.strictObject({
  body: messageBody,
  /** A note for the team, never shown to the reporter. */
  isInternal: z.boolean().default(false),
});

export const reporterMessageInputSchema = z.strictObject({ body: messageBody });

export const updateIssueSchema = z
  .strictObject({
    status: z.enum(ISSUE_STATUSES).optional(),
    priority: z.enum(ISSUE_PRIORITIES).optional(),
    /** A team member's user id, or null to unassign. */
    assigneeId: z.uuid().nullable().optional(),
    /** A lost report and a found item at the same event, or null to unlink. */
    relatedIssueId: z.uuid().nullable().optional(),
  })
  .refine((change) => Object.keys(change).length > 0, {
    message: 'Nothing to change',
  });

export const issueMessageSchema = z.object({
  id: z.uuid(),
  authorType: z.enum(ISSUE_AUTHOR_TYPES),
  authorName: z.string(),
  body: z.string(),
  isInternal: z.boolean(),
  createdAt: z.iso.datetime(),
});

const issueCore = {
  id: z.uuid(),
  reference: z.string(),
  eventId: z.uuid(),
  eventName: z.string(),
  kind: z.enum(ISSUE_KINDS),
  status: z.enum(ISSUE_STATUSES),
  priority: z.enum(ISSUE_PRIORITIES),
  source: z.enum(ISSUE_SOURCES),
  summary: z.string(),
  item: z.string(),
  reporterName: z.string(),
  assigneeId: z.uuid().nullable(),
  assigneeName: z.string(),
  needsReply: z.boolean(),
  lastActivityAt: z.iso.datetime(),
  createdAt: z.iso.datetime(),
};

export const issueSummarySchema = z.object(issueCore);

export const issueDetailSchema = z.object({
  ...issueCore,
  details: z.string(),
  location: z.string(),
  when: z.string(),
  reporterEmail: z.string(),
  reporterPhone: z.string(),
  orderId: z.uuid().nullable(),
  orderCode: orNull(z.string()),
  related: z
    .object({ id: z.uuid(), reference: z.string(), kind: z.enum(ISSUE_KINDS), summary: z.string() })
    .nullable(),
  resolvedAt: z.iso.datetime().nullable(),
  messages: z.array(issueMessageSchema),
  /** Send this back in If-Match when changing it. */
  version: z.number().int(),
});

export const issueListSchema = pageSchema(issueSummarySchema);

/** Who an issue can be given to: the roles that work issues, and door staff on its event. */
export const issueAssigneesSchema = z.object({
  items: z.array(z.object({ userId: z.uuid(), name: z.string(), role: organizationRoleSchema })),
});

export const ISSUE_SORTS = ['lastActivityAt', 'createdAt'] as const;

export const listIssuesQuerySchema = pageQuerySchema.extend({
  /** Matches a reference, a name, an email, the summary or the item. */
  q: searchTextSchema,
  eventId: z.uuid().optional(),
  status: z.enum(ISSUE_STATUS_FILTERS).default('ACTIVE'),
  kind: z.enum(ISSUE_KINDS).optional(),
  priority: z.enum(ISSUE_PRIORITIES).optional(),
  /** Only issues where the reporter wrote last. */
  needsReply: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  ...sortQuery(ISSUE_SORTS, 'lastActivityAt', 'desc'),
});

export const issueCountsSchema = z.object({
  /** Not yet resolved or closed. */
  active: z.number().int(),
  open: z.number().int(),
  urgent: z.number().int(),
  /** The reporter wrote last. */
  needsReply: z.number().int(),
});

/** What the reporter sees: no internal notes, nothing about the team, no other reports. */
export const reporterIssueSchema = z.object({
  reference: z.string(),
  kind: z.enum(ISSUE_KINDS),
  status: z.enum(ISSUE_STATUSES),
  summary: z.string(),
  details: z.string(),
  item: z.string(),
  location: z.string(),
  eventName: z.string(),
  eventSlug: z.string(),
  organiserName: z.string(),
  createdAt: z.iso.datetime(),
  canReply: z.boolean(),
  messages: z.array(issueMessageSchema.omit({ isInternal: true })),
});

export const reportedIssueSchema = z.object({ reference: z.string() });

export type IssueKind = (typeof ISSUE_KINDS)[number];
export type IssueStatus = (typeof ISSUE_STATUSES)[number];
export type IssueStatusFilter = (typeof ISSUE_STATUS_FILTERS)[number];
export type IssuePriority = (typeof ISSUE_PRIORITIES)[number];
export type IssueSource = (typeof ISSUE_SOURCES)[number];
export type ReportIssueInput = z.input<typeof reportIssueSchema>;
export type ReportIssue = z.infer<typeof reportIssueSchema>;
export type LogIssueInput = z.input<typeof logIssueSchema>;
export type LogIssue = z.infer<typeof logIssueSchema>;
export type IssueMessageInput = z.input<typeof issueMessageInputSchema>;
export type ReporterMessageInput = z.infer<typeof reporterMessageInputSchema>;
export type UpdateIssue = z.infer<typeof updateIssueSchema>;
export type IssueMessage = z.infer<typeof issueMessageSchema>;
export type IssueSummary = z.infer<typeof issueSummarySchema>;
export type IssueDetail = z.infer<typeof issueDetailSchema>;
export type IssueList = z.infer<typeof issueListSchema>;
export type ListIssuesQuery = z.infer<typeof listIssuesQuerySchema>;
export type IssueCounts = z.infer<typeof issueCountsSchema>;
export type ReporterIssue = z.infer<typeof reporterIssueSchema>;
export type ReportedIssue = z.infer<typeof reportedIssueSchema>;
