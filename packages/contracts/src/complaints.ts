import { z } from 'zod';

import { LANGUAGES } from './languages.js';
import { orNull } from './nullable.js';
import { pageQuerySchema, pageSchema } from './pagination.js';
import { phoneSchema } from './phone.js';

/**
 * Nepal's E-commerce Act and the ICT minimum standards want a complaint resolved within 15 days
 * (doc 02, "Legal context in Nepal"). Each complaint is due that many days after it arrives.
 */
export const COMPLAINT_DAYS = 15;

export const COMPLAINT_CATEGORIES = [
  'TICKETS',
  'REFUND',
  'EVENT',
  'PAYMENT',
  'PRIVACY',
  'OTHER',
] as const;

/** `OPEN` until Mela answers, `ANSWERED` once it has, `RESOLVED` when it's settled. */
export const COMPLAINT_STATUSES = ['OPEN', 'ANSWERED', 'RESOLVED'] as const;

export const COMPLAINT_FILTERS = ['open', 'overdue', 'mine', 'resolved'] as const;

const NAME_MAX = 100;
const MESSAGE_MAX = 4_000;
const REPLY_MAX = 4_000;

/** What a buyer sends from the storefront's complaints page, in English or Nepali (decision 501). */
export const createComplaintSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(1, 'Enter your name')
    .max(NAME_MAX, `Use ${String(NAME_MAX)} characters or fewer`),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email('Enter an email address, like you@example.com')),
  phone: z.union([z.literal(''), phoneSchema]).default(''),
  /** The order it's about, if any, as printed on the tickets. */
  orderCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^(M[LE]-[A-Z2-9]{6})?$/,
      'Enter the order code as it is on your tickets, like ML-7K3M9Q',
    )
    .default(''),
  category: z.enum(COMPLAINT_CATEGORIES, 'Choose what it is about'),
  message: z
    .string()
    .trim()
    .min(1, 'Tell us what happened')
    .max(MESSAGE_MAX, `Use ${String(MESSAGE_MAX)} characters or fewer`),
  /** The page's, which every email about the complaint is written in. */
  language: z.enum(LANGUAGES).optional(),
  /** Hidden from people. A bot that fills every field fills this too (decision 265). */
  website: z.string().max(200).default(''),
});

export const complaintReceiptSchema = z.object({
  reference: z.string(),
  /** When Mela will have answered by. */
  dueAt: z.iso.datetime(),
});

export const platformComplaintSchema = z.object({
  id: z.uuid(),
  reference: z.string(),
  name: z.string(),
  email: z.string(),
  category: z.enum(COMPLAINT_CATEGORIES),
  status: z.enum(COMPLAINT_STATUSES),
  orderCode: orNull(z.string()),
  organizationName: orNull(z.string()),
  assigneeName: orNull(z.string()),
  dueAt: z.iso.datetime(),
  isOverdue: z.boolean(),
  createdAt: z.iso.datetime(),
  resolvedAt: z.iso.datetime().nullable(),
});

export const platformComplaintDetailSchema = platformComplaintSchema.extend({
  phone: z.string(),
  message: z.string(),
  language: z.enum(LANGUAGES),
  assigneeId: z.uuid().nullable(),
  replies: z.array(
    z.object({
      id: z.uuid(),
      authorName: z.string(),
      body: z.string(),
      createdAt: z.iso.datetime(),
    }),
  ),
});

export const listPlatformComplaintsQuerySchema = pageQuerySchema.extend({
  filter: z.enum(COMPLAINT_FILTERS).optional(),
});

export const complaintReplySchema = z.strictObject({
  body: z
    .string()
    .trim()
    .min(1, 'Write the reply')
    .max(REPLY_MAX, `Use ${String(REPLY_MAX)} characters or fewer`),
});

export const platformComplaintListSchema = pageSchema(platformComplaintSchema);

export type ComplaintCategory = (typeof COMPLAINT_CATEGORIES)[number];
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];
export type CreateComplaint = z.infer<typeof createComplaintSchema>;
export type ComplaintReceipt = z.infer<typeof complaintReceiptSchema>;
export type PlatformComplaint = z.infer<typeof platformComplaintSchema>;
export type PlatformComplaintDetail = z.infer<typeof platformComplaintDetailSchema>;
export type PlatformComplaintList = z.infer<typeof platformComplaintListSchema>;
export type ListPlatformComplaintsQuery = z.infer<typeof listPlatformComplaintsQuerySchema>;
export type ComplaintReply = z.infer<typeof complaintReplySchema>;
