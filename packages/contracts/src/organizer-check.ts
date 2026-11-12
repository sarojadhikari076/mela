import { z } from 'zod';

import { pageQuerySchema, pageSchema } from './pagination.js';

/**
 * Who an organiser is and where Mela sends their rupees, checked by Mela's staff before any payout
 * (decision 464). Nepal's rules: a PAN for every seller, a citizenship certificate or a company's
 * registration, and a bank account in the organiser's own name.
 */
export const ORGANIZER_KINDS = ['INDIVIDUAL', 'COMPANY'] as const;
export const ORGANIZER_CHECK_STATUSES = [
  'DRAFT',
  'SUBMITTED',
  'CHANGES_REQUESTED',
  'APPROVED',
  'REJECTED',
] as const;
export const ORGANIZER_CHECK_DECISIONS = ['APPROVE', 'REQUEST_CHANGES', 'REJECT'] as const;
export const VERIFICATION_DOCUMENT_KINDS = [
  'IDENTITY',
  'COMPANY_REGISTRATION',
  'PAN_CERTIFICATE',
  'BANK_PROOF',
] as const;
export const VERIFICATION_DOCUMENT_TYPES = ['image/jpeg', 'image/png', 'application/pdf'] as const;
export const VERIFICATION_DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;

export type OrganizerKind = (typeof ORGANIZER_KINDS)[number];
export type OrganizerCheckStatus = (typeof ORGANIZER_CHECK_STATUSES)[number];
export type OrganizerCheckDecision = (typeof ORGANIZER_CHECK_DECISIONS)[number];
export type VerificationDocumentKind = (typeof VERIFICATION_DOCUMENT_KINDS)[number];

/** What still stands between a check and sending it: a field, or a document by its kind. */
export type OrganizerCheckMissing =
  | 'legalName'
  | 'panNumber'
  | 'registrationNumber'
  | 'address'
  | 'phone'
  | 'bankName'
  | 'accountName'
  | 'accountNumber'
  | `document:${VerificationDocumentKind}`;

const line = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use ${String(max)} characters or fewer`)
    .refine((value) => !/[\p{Cc}]/u.test(value), 'Use a single line, without special characters');

/** Every field may be left empty while it is a draft; sending it is what asks for all of them. */
export const saveOrganizerCheckSchema = z.strictObject({
  kind: z.enum(ORGANIZER_KINDS),
  legalName: line(120),
  panNumber: z
    .string()
    .trim()
    .regex(/^([0-9]{9})?$/, 'A PAN is nine digits'),
  registrationNumber: line(40),
  address: line(200),
  phone: line(20),
  bankName: line(80),
  bankBranch: line(80),
  accountName: line(120),
  /** Left out keeps the account number already saved, which is never sent back to a browser. */
  accountNumber: z
    .string()
    .trim()
    .regex(
      /^[0-9A-Za-z]{6,24}$/,
      'Use the account number as your bank writes it, 6 to 24 characters',
    )
    .optional(),
});

export const organizerCheckDocumentSchema = z.object({
  id: z.uuid(),
  kind: z.enum(VERIFICATION_DOCUMENT_KINDS),
  fileName: z.string(),
  contentType: z.enum(VERIFICATION_DOCUMENT_TYPES),
  sizeBytes: z.number().int(),
  uploadedAt: z.iso.datetime(),
});

export const organizerCheckSchema = z.object({
  status: z.enum(ORGANIZER_CHECK_STATUSES),
  kind: z.enum(ORGANIZER_KINDS),
  legalName: z.string(),
  panNumber: z.string(),
  registrationNumber: z.string(),
  address: z.string(),
  phone: z.string(),
  bankName: z.string(),
  bankBranch: z.string(),
  accountName: z.string(),
  /** The account is only ever named by these. Empty until one is saved. */
  accountNumberLast4: z.string(),
  documents: z.array(organizerCheckDocumentSchema),
  missing: z.array(z.string()),
  reviewNote: z.string(),
  submittedAt: z.iso.datetime().nullable(),
  reviewedAt: z.iso.datetime().nullable(),
  /** Whether Mela can pay this organiser out today. */
  canBePaid: z.boolean(),
  version: z.number().int(),
});

export const prepareDocumentSchema = z.strictObject({
  kind: z.enum(VERIFICATION_DOCUMENT_KINDS),
  fileName: line(200).pipe(z.string().min(1, 'Name the file')),
  contentType: z.enum(VERIFICATION_DOCUMENT_TYPES, 'Send a JPEG, PNG or PDF'),
  sizeBytes: z
    .number()
    .int()
    .positive()
    .max(VERIFICATION_DOCUMENT_MAX_BYTES, 'Send a file of 10 MB or less'),
});

export const preparedDocumentSchema = z.object({
  id: z.uuid(),
  uploadUrl: z.url(),
  /** Sent with the upload exactly as given, because storage signed them. */
  uploadHeaders: z.record(z.string(), z.string()),
});

/** Staff's queue: checks waiting first, oldest first, then the rest. */
export const listOrganizerChecksQuerySchema = pageQuerySchema.extend({
  status: z.enum(ORGANIZER_CHECK_STATUSES).optional(),
});

export const organizerCheckRowSchema = z.object({
  organization: z.object({ id: z.uuid(), name: z.string(), slug: z.string() }),
  status: z.enum(ORGANIZER_CHECK_STATUSES),
  kind: z.enum(ORGANIZER_KINDS),
  legalName: z.string(),
  submittedAt: z.iso.datetime().nullable(),
});

export const organizerCheckListSchema = pageSchema(organizerCheckRowSchema);

/** What staff see: everything the owner does, with each document behind a link for a few minutes. */
export const staffOrganizerCheckSchema = organizerCheckSchema.extend({
  organization: z.object({ id: z.uuid(), name: z.string(), slug: z.string() }),
  documents: z.array(organizerCheckDocumentSchema.extend({ url: z.url() })),
  approvedAt: z.iso.datetime().nullable(),
});

export const decideOrganizerCheckSchema = z
  .strictObject({
    decision: z.enum(ORGANIZER_CHECK_DECISIONS),
    note: z.string().trim().max(1000).default(''),
  })
  .refine(({ decision, note }) => decision === 'APPROVE' || note.length >= 10, {
    path: ['note'],
    message: 'Say what the organiser needs to do, in at least 10 characters',
  });

export const revealedAccountSchema = z.object({ accountNumber: z.string() });

export type SaveOrganizerCheck = z.infer<typeof saveOrganizerCheckSchema>;
export type OrganizerCheck = z.infer<typeof organizerCheckSchema>;
export type OrganizerCheckDocument = z.infer<typeof organizerCheckDocumentSchema>;
export type PrepareDocument = z.infer<typeof prepareDocumentSchema>;
export type PreparedDocument = z.infer<typeof preparedDocumentSchema>;
export type ListOrganizerChecksQuery = z.infer<typeof listOrganizerChecksQuerySchema>;
export type OrganizerCheckRow = z.infer<typeof organizerCheckRowSchema>;
export type OrganizerCheckList = z.infer<typeof organizerCheckListSchema>;
export type StaffOrganizerCheck = z.infer<typeof staffOrganizerCheckSchema>;
export type DecideOrganizerCheck = z.infer<typeof decideOrganizerCheckSchema>;
export type RevealedAccount = z.infer<typeof revealedAccountSchema>;
