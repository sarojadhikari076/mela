import { z } from 'zod';

import { BUYER_NAME_MAX_LENGTH } from './checkout.js';
import { EVENT_EDITOR_ROLES } from './event.js';
import { ORDER_READER_ROLES } from './orders.js';
import { pageQuerySchema, pageSchema, searchTextSchema } from './pagination.js';

/** Guests are names and emails, like orders, so whoever reads orders reads the list. */
export const GUEST_READER_ROLES = ORDER_READER_ROLES;

/** Giving away places is an event decision, not a money one, so finance only reads. */
export const GUEST_EDITOR_ROLES = EVENT_EDITOR_ROLES;

/** Doc 03 keeps a guest's group small. A larger party is a few guests. */
export const GUEST_MAX_QUANTITY = 10;
export const GUEST_NOTE_MAX_LENGTH = 200;
/** One upload. A festival's guest list is a few hundred, and this keeps a request well under 1 MB. */
export const GUEST_IMPORT_MAX_ROWS = 2_000;
export const GUEST_IMPORT_MAX_BYTES = 512 * 1_024;

/** The columns a template has, in its order. Headers are matched loosely, so a hand-made file works. */
export const GUEST_CSV_COLUMNS = [
  'First name',
  'Last name',
  'Email',
  'Ticket',
  'Quantity',
  'Note',
] as const;

/**
 * No name or note starts with these, and a spreadsheet would run one as a formula. `+` and `-`
 * are allowed, because "+1 from the band" is a normal note, and every CSV we write escapes them
 * (decision 188).
 */
export const GUEST_FORBIDDEN_START = /^[=@\t\r]/;

export const GUEST_STATUSES = ['ACTIVE', 'REVOKED'] as const;

const nameField = (label: string, min: number) =>
  z
    .string()
    .trim()
    .min(min, `Enter the ${label}`)
    .max(
      BUYER_NAME_MAX_LENGTH,
      `Keep the ${label} under ${String(BUYER_NAME_MAX_LENGTH)} characters`,
    )
    .refine((value) => !GUEST_FORBIDDEN_START.test(value), {
      message: `The ${label} can't start with = or @`,
    });

const guestDetailsShape = {
  firstName: nameField('first name', 1),
  /** Optional, because a guest list often has a stage name or one name only. */
  lastName: nameField('last name', 0),
  /** Optional, unless the ticket is to be emailed. */
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.union([z.literal(''), z.email('Enter a valid email address')])),
  note: z
    .string()
    .trim()
    .max(GUEST_NOTE_MAX_LENGTH, `Keep the note under ${String(GUEST_NOTE_MAX_LENGTH)} characters`)
    .refine((value) => !GUEST_FORBIDDEN_START.test(value), {
      message: "The note can't start with = or @",
    }),
};

export const guestInputSchema = z
  .strictObject({
    ...guestDetailsShape,
    ticketTypeId: z.uuid('Choose a ticket'),
    quantity: z
      .number()
      .int()
      .min(1, 'Add at least one ticket')
      .max(GUEST_MAX_QUANTITY, `Add up to ${String(GUEST_MAX_QUANTITY)} tickets per guest`),
    sendEmail: z.boolean(),
  })
  .refine(({ sendEmail, email }) => !sendEmail || email !== '', {
    path: ['email'],
    message: 'Enter an email to send the ticket to',
  });

/** Name, email and note. A different ticket or quantity is a new guest, so places stay exact. */
export const guestUpdateSchema = z.strictObject(guestDetailsShape);

export const guestSchema = z.object({
  /** The order behind the guest. */
  id: z.uuid(),
  orderCode: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  email: z.string(),
  note: z.string(),
  ticketTypeId: z.uuid(),
  ticketName: z.string(),
  quantity: z.number().int(),
  status: z.enum(GUEST_STATUSES),
  /** Tickets let in at the door. */
  checkedIn: z.number().int(),
  isEmailed: z.boolean(),
  /** The upload's file name, or null for a guest added by hand. */
  importName: z.string().nullable(),
  addedAt: z.iso.datetime(),
  /** Send this back in If-Match when editing. */
  version: z.number().int(),
});

export const guestListSchema = pageSchema(guestSchema).extend({
  /** Places given to live guests, across every page. */
  activeTickets: z.number().int(),
});

export const listGuestsQuerySchema = pageQuerySchema.extend({
  /** Matches a name, an email, a note or an order code. */
  q: searchTextSchema,
  status: z.enum(GUEST_STATUSES).optional(),
});

export const guestImportRequestSchema = z.strictObject({
  csv: z
    .string()
    .min(1, 'The file is empty')
    .max(GUEST_IMPORT_MAX_BYTES, 'Keep the file under 512 KB, or split it in two'),
  fileName: z.string().trim().max(200).default('guests.csv'),
  /** For rows with no Ticket column, or an empty one. */
  ticketTypeId: z.uuid().nullable().default(null),
});

export const confirmGuestImportSchema = guestImportRequestSchema.extend({
  /** Made by the browser for each confirm, so a repeat adds nobody twice. */
  clientKey: z.uuid(),
  sendEmail: z.boolean(),
});

export const GUEST_ROW_STATUSES = ['READY', 'DUPLICATE', 'ERROR'] as const;

export const guestImportRowSchema = z.object({
  /** The line in the file, counting the header as 1. */
  line: z.number().int(),
  firstName: z.string(),
  lastName: z.string(),
  email: z.string(),
  ticketName: z.string(),
  ticketTypeId: z.uuid().nullable(),
  quantity: z.number().int(),
  note: z.string(),
  status: z.enum(GUEST_ROW_STATUSES),
  /** Why a row won't be added, each as a sentence. */
  problems: z.array(z.string()),
});

export const guestImportCapacitySchema = z.object({
  ticketTypeId: z.uuid(),
  ticketName: z.string(),
  needed: z.number().int(),
  available: z.number().int(),
});

export const guestImportPreviewSchema = z.object({
  rows: z.array(guestImportRowSchema),
  ready: z.number().int(),
  duplicates: z.number().int(),
  errors: z.number().int(),
  /** Tickets the ready rows would issue. */
  tickets: z.number().int(),
  /** One line per ticket the ready rows use. */
  capacity: z.array(guestImportCapacitySchema),
  /** Every ticket has room for what the ready rows need. */
  fits: z.boolean(),
  /** A header, column or file problem that stops the whole file. */
  fileProblem: z.string().nullable(),
});

export const guestImportResultSchema = z.object({
  id: z.uuid(),
  guests: z.number().int(),
  tickets: z.number().int(),
  skipped: z.number().int(),
});

export type GuestInput = z.infer<typeof guestInputSchema>;
export type GuestUpdate = z.infer<typeof guestUpdateSchema>;
export type GuestView = z.infer<typeof guestSchema>;
export type GuestList = z.infer<typeof guestListSchema>;
export type GuestStatus = (typeof GUEST_STATUSES)[number];
export type ListGuestsQuery = z.infer<typeof listGuestsQuerySchema>;
export type GuestImportRequest = z.infer<typeof guestImportRequestSchema>;
export type ConfirmGuestImport = z.infer<typeof confirmGuestImportSchema>;
export type GuestImportRow = z.infer<typeof guestImportRowSchema>;
export type GuestImportPreview = z.infer<typeof guestImportPreviewSchema>;
export type GuestImportResult = z.infer<typeof guestImportResultSchema>;
