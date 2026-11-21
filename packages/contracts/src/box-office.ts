import { z } from 'zod';

import { moneySchema } from './catalog.js';
import { LANGUAGES } from './languages.js';
import { DOOR_PAYMENTS } from './orders.js';
import { phoneSchema, SMS_COUNTRY_CODES } from './phone.js';
import { optionalEmailInput, singleLine } from './text.js';

/**
 * Selling at the gate, at a counter and through outlets and agents (doc 07, "Box office",
 * decisions 456 to 458).
 */

/** The most one box office sale can hold, as a door's queue needs and no more. */
export const BOX_OFFICE_MAX_QUANTITY = 20;

/** An event a member can sell for, with what they can sell there. */
export const boxOfficeTicketSchema = z.object({
  ticketTypeId: z.uuid(),
  name: z.string(),
  /** What one costs the buyer all in, exactly as online (decision 456). */
  price: moneySchema,
  /** How many this member can sell now: what is left of their allocation, or of open stock. */
  available: z.number().int(),
  /** Whether those come from an allocation set aside for this member. */
  isAllocated: z.boolean(),
});

export const boxOfficeEventSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  startsAt: z.iso.datetime(),
  timezone: z.string(),
  tickets: z.array(boxOfficeTicketSchema),
  /** The countries a ticket can be texted to from this server; empty where none can. */
  smsCountries: z.array(z.enum(SMS_COUNTRY_CODES)),
  /** What texting the tickets adds to a sale, at home and abroad (decision 453). */
  smsFeeAtHome: moneySchema,
  smsFeeAbroad: moneySchema,
  /** The event currency's own country, where the phone field starts. */
  homeCountry: z.enum(SMS_COUNTRY_CODES).nullable(),
});

export const boxOfficeEventListSchema = z.object({ items: z.array(boxOfficeEventSchema) });

/** The longest a buyer's first or last name may be. */
export const BOX_OFFICE_BUYER_NAME_MAX_LENGTH = 100;

const buyerNameSchema = singleLine(BOX_OFFICE_BUYER_NAME_MAX_LENGTH);

/** Who bought it, all optional: a queue at the gate can't wait for a form. */
export const boxOfficeBuyerSchema = z.strictObject({
  firstName: buyerNameSchema.default(''),
  lastName: buyerNameSchema.default(''),
  /** Emails the tickets as well. */
  email: optionalEmailInput('Enter an email address like you@example.com').default(''),
  /** Texts the tickets as well, to a mobile in a country Mela texts (decision 458). */
  phone: z.union([z.literal(''), phoneSchema]).default(''),
  phoneCountry: z.enum(SMS_COUNTRY_CODES).optional(),
});

export const boxOfficeSaleInputSchema = z.strictObject({
  /** Made by the device for each sale, so a retry is the same sale (decision 456). */
  key: z.uuid(),
  lines: z
    .array(
      z.strictObject({
        ticketTypeId: z.uuid(),
        quantity: z.number().int().min(1).max(BOX_OFFICE_MAX_QUANTITY),
      }),
    )
    .min(1, 'Choose a ticket')
    .max(10),
  payment: z.enum(DOOR_PAYMENTS),
  buyer: boxOfficeBuyerSchema.default({ firstName: '', lastName: '', email: '', phone: '' }),
  /** The seller's screen's, which the buyer's email and SMS are written in. */
  language: z.enum(LANGUAGES).optional(),
});

/** One ticket as the seller shows it: its QR, drawn on the server as SVG. */
export const boxOfficeTicketQrSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  doorCode: z.string(),
  qrSvg: z.string(),
});

export const boxOfficeSaleSchema = z.object({
  orderId: z.uuid(),
  orderCode: z.string(),
  /** Opens the tickets page and its PDF, which prints them. */
  orderToken: z.string(),
  /** What the buyer pays the seller, Mela's fee and any SMS fee inside it. */
  total: moneySchema,
  payment: z.enum(DOOR_PAYMENTS),
  tickets: z.array(boxOfficeTicketQrSchema),
  isEmailed: z.boolean(),
  isTexted: z.boolean(),
});

/** What one seller took, by how it was paid: what they should hand over. */
export const sellerTakingsSchema = z.object({
  userId: z.string(),
  name: z.string(),
  orders: z.number().int(),
  tickets: z.number().int(),
  cash: moneySchema,
  qr: moneySchema,
  card: moneySchema,
  total: moneySchema,
  /** Mela's fee on these sales, which the organiser owes until a payout settles it (456). */
  feeOwed: moneySchema,
});

export const boxOfficeReportSchema = z.object({
  /** Every seller's, for a manager; only their own, for anyone else. */
  sellers: z.array(sellerTakingsSchema),
  total: moneySchema,
  feeOwed: moneySchema,
});

/** Places set aside for one member to sell (decision 457). */
export const allocationSchema = z.object({
  id: z.uuid(),
  userId: z.string(),
  sellerName: z.string(),
  sellerEmail: z.string(),
  ticketTypeId: z.uuid(),
  ticketName: z.string(),
  quantity: z.number().int(),
  sold: z.number().int(),
  left: z.number().int(),
  updatedAt: z.iso.datetime(),
});

export const allocationListSchema = z.object({ items: z.array(allocationSchema) });

/** The most tickets one save sets aside for a seller: more than any event sells. */
export const MAX_ALLOCATION_TICKETS = 50;

/**
 * Sets how many one member may sell of each of several tickets, in one save that lands whole or
 * not at all (decision 459). Never below what they have sold of each; a ticket left out is left
 * as it is.
 */
export const setAllocationsSchema = z.strictObject({
  userId: z.string().min(1),
  items: z
    .array(
      z.strictObject({
        ticketTypeId: z.uuid(),
        quantity: z.number().int().min(0).max(100_000),
      }),
    )
    .min(1)
    .max(MAX_ALLOCATION_TICKETS)
    .refine(
      (items) => new Set(items.map(({ ticketTypeId }) => ticketTypeId)).size === items.length,
      {
        message: 'Name each ticket once',
      },
    ),
});

export type BoxOfficeTicket = z.infer<typeof boxOfficeTicketSchema>;
export type BoxOfficeEvent = z.infer<typeof boxOfficeEventSchema>;
export type BoxOfficeEventList = z.infer<typeof boxOfficeEventListSchema>;
export type BoxOfficeSaleInput = z.infer<typeof boxOfficeSaleInputSchema>;
export type BoxOfficeSaleInputValues = z.input<typeof boxOfficeSaleInputSchema>;
export type BoxOfficeSale = z.infer<typeof boxOfficeSaleSchema>;
export type BoxOfficeReport = z.infer<typeof boxOfficeReportSchema>;
export type SellerTakings = z.infer<typeof sellerTakingsSchema>;
export type AllocationView = z.infer<typeof allocationSchema>;
export type AllocationList = z.infer<typeof allocationListSchema>;
export type SetAllocations = z.infer<typeof setAllocationsSchema>;
