import { z } from 'zod';

import { ISSUE_KINDS, ISSUE_STATUSES, issueReferenceSchema, reportIssueSchema } from './issues.js';
import { LANGUAGES } from './languages.js';
import { orNull } from './nullable.js';
import { buyerDataExportSchema, erasureResultSchema, exportedReportSchema } from './privacy.js';
import {
  lookupCodeSchema,
  requestTicketLookupSchema,
  ticketLookupResultSchema,
  verifyTicketLookupSchema,
} from './ticket-lookup.js';

/**
 * What a buyer account proves it owns (ADR 0012, decision 1033): an email address, or a mobile it
 * typed a texted code from. An account reaches the orders placed with them, and the family pages
 * its mobiles open, and nothing a contact merely typed on an order reaches (decision 455).
 */
export const BUYER_CONTACT_KINDS = ['EMAIL', 'PHONE'] as const;

export type BuyerContactKind = (typeof BUYER_CONTACT_KINDS)[number];

export const accountContactSchema = z.object({
  /** Null for the address the account signs in with, which goes only with the account. */
  id: z.uuid().nullable(),
  kind: z.enum(BUYER_CONTACT_KINDS),
  /** An address in lower case, or a mobile in E.164. */
  value: z.string(),
  provedAt: z.iso.datetime().nullable(),
});

export const accountContactListSchema = z.object({ items: z.array(accountContactSchema) });

/** Asks for a code to the address or the mobile, as Find my tickets does. */
export const requestAccountContactSchema = requestTicketLookupSchema;

/** The code, which proves the contact and adds it to the account. */
export const verifyAccountContactSchema = verifyTicketLookupSchema;

/** Every order on the account's proved contacts, each with the token that opens it. */
export const accountOrdersSchema = ticketLookupResultSchema;

/**
 * A family session for each proved mobile a palace booking knows, so My functions opens the family
 * pages with no code of their own (decision 923).
 */
export const accountFamilySessionsSchema = z.object({
  items: z.array(
    z.object({
      /** The mobile, in E.164. */
      phone: z.string(),
      token: z.string(),
      expiresAt: z.iso.datetime(),
    }),
  ),
});

/**
 * The account's own copy of everything held about it (doc 09's right of access, decision 1048):
 * My data's download for each contact it proved, as that contact's code would open it, and the
 * reports made from the account itself. The session proves the contacts, as it does to reach
 * their orders, so no code is asked for.
 */
export const accountDataExportSchema = z.object({
  requestedAt: z.iso.datetime(),
  account: z.object({ name: z.string(), createdAt: z.iso.datetime() }),
  contacts: z.array(buyerDataExportSchema),
  /** Reports made signed in, which no proved address may reach (decision 1049). */
  reports: z.array(exportedReportSchema),
  /** The households the account keeps to invite, with its own tags (decision 1126). */
  addressBook: z.array(
    z.object({
      name: z.string(),
      invited: z.int(),
      phone: orNull(z.string()),
      /** Lower case, or null (ADR 0015). */
      email: orNull(z.string()),
      tags: z.array(z.string()),
      createdAt: z.iso.datetime(),
    }),
  ),
});

/** Asks for the code that deletes the account, sent to what it signs in with (decision 1048). */
export const requestAccountDeletionSchema = z.strictObject({
  /** The app's, so the code arrives in the language it will be typed into. */
  language: z.enum(LANGUAGES).optional(),
});

/**
 * The code, which deletes the account and erases everything its proved contacts reach, through
 * the same erasure as My data's (decisions 319 and 1048). It is a code for this alone: one asked
 * for to erase a single address on the web can't be spent on closing an account.
 */
export const deleteAccountSchema = z.strictObject({ code: lookupCodeSchema });

/** What went, summed across the account's contacts. The account itself always goes. */
export const accountDeletionSchema = erasureResultSchema.omit({ account: true });

/**
 * A report the account can follow (decision 1049): one made from the account, or one made with an
 * address it proved, each with the token its emailed link carries.
 */
export const accountIssueSchema = z.object({
  reference: z.string(),
  kind: z.enum(ISSUE_KINDS),
  status: z.enum(ISSUE_STATUSES),
  summary: z.string(),
  eventName: z.string(),
  createdAt: z.iso.datetime(),
  lastActivityAt: z.iso.datetime(),
  /** The team wrote last, so there is a reply to read. */
  hasReply: z.boolean(),
  token: z.string(),
});

export const accountIssuesSchema = z.object({ items: z.array(accountIssueSchema) });

/**
 * A problem reported signed in, from an order or an event: the public form's fields less its bot
 * trap, which a signed-in caller has already passed, and the event it is about.
 */
export const reportAccountIssueSchema = reportIssueSchema.omit({ website: true }).extend({
  slug: z.string().trim().min(1).max(120),
});

export const accountReportedIssueSchema = z.object({
  reference: issueReferenceSchema,
  /** Opens the report at once, as its emailed link does. */
  token: z.string(),
});

export type AccountContact = z.infer<typeof accountContactSchema>;
export type AccountContactList = z.infer<typeof accountContactListSchema>;
export type RequestAccountContact = z.infer<typeof requestAccountContactSchema>;
export type VerifyAccountContact = z.infer<typeof verifyAccountContactSchema>;
export type AccountOrders = z.infer<typeof accountOrdersSchema>;
export type AccountFamilySessions = z.infer<typeof accountFamilySessionsSchema>;
export type AccountDataExport = z.infer<typeof accountDataExportSchema>;
export type RequestAccountDeletion = z.infer<typeof requestAccountDeletionSchema>;
export type DeleteAccount = z.infer<typeof deleteAccountSchema>;
export type AccountDeletion = z.infer<typeof accountDeletionSchema>;
export type AccountIssue = z.infer<typeof accountIssueSchema>;
export type AccountIssues = z.infer<typeof accountIssuesSchema>;
export type ReportAccountIssue = z.infer<typeof reportAccountIssueSchema>;
export type ReportAccountIssueInput = z.input<typeof reportAccountIssueSchema>;
export type AccountReportedIssue = z.infer<typeof accountReportedIssueSchema>;
