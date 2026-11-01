import { z } from 'zod';

import { moneySchema } from './catalog.js';
import { COUNTRY_CODES } from './countries.js';

const MAX_LINES = 20;
const MAX_LINE_QUANTITY = 50;
const MAX_CHOICES_PER_LINE = 20;
const NAME_MAX_LENGTH = 100;
const ADDRESS_LINE_MAX_LENGTH = 200;
const POSTCODE_MAX_LENGTH = 12;
/** E.164 allows 15 digits, and the shortest real numbers have about 7. */
const PHONE_PATTERN = /^\+?\d{7,15}$/;
const UK_POSTCODE_PATTERN = /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/;

export const CHECKOUT_STATUSES = ['OPEN', 'COMPLETED', 'EXPIRED', 'CANCELLED', 'REFUNDED'] as const;

/** Each ticket on a line gets the same choices, so two sizes are two lines. */
export const checkoutLineInputSchema = z.strictObject({
  ticketTypeId: z.uuid(),
  quantity: z.number().int().min(1).max(MAX_LINE_QUANTITY),
  choiceIds: z.array(z.uuid()).max(MAX_CHOICES_PER_LINE),
});

export const createCheckoutSchema = z.strictObject({
  eventSlug: z.string().min(1).max(200),
  /** Made by the browser once per attempt, so a double click returns the same checkout. */
  clientKey: z.uuid(),
  lines: z.array(checkoutLineInputSchema).min(1).max(MAX_LINES),
});

/** People type numbers with spaces and brackets, so those go before it's checked. */
const phoneSchema = z
  .string()
  .transform((phone) => phone.replace(/[\s().-]/g, ''))
  .pipe(z.string().regex(PHONE_PATTERN, 'Enter a phone number, like 07700 900123'));

export const checkoutDetailsSchema = z
  .strictObject({
    firstName: z.string().trim().min(1, 'Enter your first name').max(NAME_MAX_LENGTH),
    lastName: z.string().trim().min(1, 'Enter your last name').max(NAME_MAX_LENGTH),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.email('Enter an email address like you@example.com')),
    phone: phoneSchema,
    addressLine1: z
      .string()
      .trim()
      .min(1, 'Enter the first line of your address')
      .max(ADDRESS_LINE_MAX_LENGTH),
    addressLine2: z.string().trim().max(ADDRESS_LINE_MAX_LENGTH),
    city: z.string().trim().min(1, 'Enter your town or city').max(ADDRESS_LINE_MAX_LENGTH),
    postcode: z
      .string()
      .trim()
      .toUpperCase()
      .min(1, 'Enter your postcode')
      .max(POSTCODE_MAX_LENGTH),
    country: z.enum(COUNTRY_CODES),
    ageConfirmed: z.boolean(),
  })
  .refine(({ country, postcode }) => country !== 'GB' || UK_POSTCODE_PATTERN.test(postcode), {
    path: ['postcode'],
    message: 'Enter a postcode like BS1 5TR',
  });

export const checkoutLineSchema = z.object({
  id: z.uuid(),
  ticketTypeId: z.uuid(),
  name: z.string(),
  choices: z.array(z.string()),
  quantity: z.number().int(),
  /** All in, for one ticket. */
  unitPrice: moneySchema,
  total: moneySchema,
});

/** The server's figures. A browser only shows them. See rule 2 in doc 00. */
export const checkoutSchema = z.object({
  id: z.uuid(),
  status: z.enum(CHECKOUT_STATUSES),
  eventSlug: z.string(),
  eventName: z.string(),
  /** What the buyer sees beside their basket, so they know what they're paying for. */
  event: z.object({
    startsAt: z.iso.datetime(),
    timezone: z.string(),
    venueName: z.string(),
    city: z.string(),
    coverImageUrl: z.url().nullable(),
  }),
  expiresAt: z.iso.datetime(),
  firstName: z.string(),
  lastName: z.string(),
  email: z.string(),
  phone: z.string(),
  addressLine1: z.string(),
  addressLine2: z.string(),
  city: z.string(),
  postcode: z.string(),
  country: z.string(),
  ageConfirmed: z.boolean(),
  /** Buyers must declare they meet this. Null when nothing in the basket has an age limit. */
  minimumAge: z.number().int().nullable(),
  lines: z.array(checkoutLineSchema),
  bookingFee: moneySchema,
  total: moneySchema,
  /** Set once the order exists. The confirmation page waits for this. */
  orderCode: z.string().nullable(),
  /** Opens the order's tickets. Null until the order exists. */
  orderToken: z.string().nullable(),
});

export const createdCheckoutSchema = checkoutSchema.extend({
  /** Proves this browser made the checkout. There's no account to check instead. */
  token: z.string(),
});

/** A free order has no payment to make, so it comes back already finished. */
export const checkoutPaymentSchema = z.object({
  orderCode: z.string().nullable(),
  publishableKey: z.string().nullable(),
  stripeAccountId: z.string().nullable(),
  clientSecret: z.string().nullable(),
});

export const orderTicketsSchema = z.object({
  code: z.string(),
  status: z.string(),
  firstName: z.string(),
  email: z.string(),
  eventName: z.string(),
  eventSlug: z.string(),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  timezone: z.string(),
  venueName: z.string(),
  venueAddress: z.string(),
  city: z.string(),
  coverImageUrl: z.url().nullable(),
  /** The event's own words, shown with the tickets because that's where buyers look. */
  refundPolicy: z.string(),
  minimumAge: z.number().int().nullable(),
  total: moneySchema,
  items: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      choices: z.array(z.string()),
      quantity: z.number().int(),
    }),
  ),
  /** False for the moment between paying and the worker issuing tickets. */
  isReady: z.boolean(),
  tickets: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      manualCode: z.string(),
      status: z.string(),
      /** What the QR code holds. Null once a ticket is void, so it can't be shown at the door. */
      credential: z.string().nullable(),
    }),
  ),
});

export type OrderTickets = z.infer<typeof orderTicketsSchema>;
export type CheckoutPayment = z.infer<typeof checkoutPaymentSchema>;
export type CheckoutLineInput = z.infer<typeof checkoutLineInputSchema>;
export type CreateCheckoutInput = z.infer<typeof createCheckoutSchema>;
export type CheckoutDetails = z.infer<typeof checkoutDetailsSchema>;
export type CheckoutView = z.infer<typeof checkoutSchema>;
export type CreatedCheckout = z.infer<typeof createdCheckoutSchema>;
