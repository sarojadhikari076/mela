import { z } from 'zod';

import { moneySchema, OPTION_GROUP_TYPES } from './catalog.js';
import { COUNTRY_CODES } from './countries.js';
import { LANGUAGES } from './languages.js';
import { MAX_ANSWER_LENGTH } from './limits.js';
import { orNull } from './nullable.js';
import { ORDER_STATUSES } from './order-status.js';
import { PAYMENT_PROVIDERS } from './payments.js';
import { PROMO_CODE_MAX_LENGTH } from './promotion.js';

const MAX_LINES = 20;
const MAX_LINE_QUANTITY = 50;
const MAX_CHOICES_PER_LINE = 20;
const MAX_ORDER_QUESTIONS = 50;
export const BUYER_NAME_MAX_LENGTH = 100;
export const ADDRESS_LINE_MAX_LENGTH = 200;
export const POSTCODE_MAX_LENGTH = 12;
/** E.164 allows 15 digits, and the shortest real numbers have about 7. */
const PHONE_PATTERN = /^\+?\d{7,15}$/;
export const UK_POSTCODE_PATTERN = /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/;

export const CHECKOUT_STATUSES = ['OPEN', 'COMPLETED', 'EXPIRED', 'CANCELLED', 'REFUNDED'] as const;

const answerTextSchema = z
  .string()
  .trim()
  .max(MAX_ANSWER_LENGTH, `Use ${String(MAX_ANSWER_LENGTH)} characters or fewer`);

/** Each ticket on a line gets the same answers, so two sizes are two lines. */
export const checkoutLineInputSchema = z.strictObject({
  ticketTypeId: z.uuid(),
  quantity: z.number().int().min(1).max(MAX_LINE_QUANTITY),
  choiceIds: z.array(z.uuid()).max(MAX_CHOICES_PER_LINE),
  textAnswers: z
    .array(z.strictObject({ optionGroupId: z.uuid(), text: answerTextSchema.min(1) }))
    .max(MAX_CHOICES_PER_LINE)
    .default([]),
});

export const createCheckoutSchema = z.strictObject({
  eventSlug: z.string().min(1).max(200),
  /** Made by the browser once per attempt, so a double click returns the same checkout. */
  clientKey: z.uuid(),
  /**
   * Made once per browser and kept, so one device can't hold capacity for a crowd. A determined
   * script can make a new one each time, which is what the address limit and the bot check are
   * for; this stops the cheap version of hoarding (doc 07).
   */
  deviceKey: z.uuid(),
  lines: z.array(checkoutLineInputSchema).min(1).max(MAX_LINES),
  /** The language the buyer is reading the storefront in (decision 440). English if left out. */
  language: z.enum(LANGUAGES).optional(),
  /**
   * Cloudflare Turnstile's answer, when the storefront was given a site key. The API refuses a
   * checkout without one **only** when it has a secret key of its own, so a deployment with no
   * keys asks for no token at all (decision 331).
   */
  botCheckToken: z.string().min(1).max(2048).optional(),
});

/** How many checkouts one device, and one address, may hold at once. Doc 07. */
export const MAX_ACTIVE_CHECKOUTS_PER_DEVICE = 3;
export const MAX_ACTIVE_CHECKOUTS_PER_ADDRESS = 10;

/** People type numbers with spaces and brackets, so those go before it's checked. */
export const phoneSchema = z
  .string()
  .transform((phone) => phone.replace(/[\s().-]/g, ''))
  .pipe(z.string().regex(PHONE_PATTERN, 'Enter a phone number, like 07700 900123'));

/** Loose on purpose: every refusal gets the same answer, including for nonsense. */
export const applyPromoCodeSchema = z.strictObject({
  code: z.string().trim().min(1).max(PROMO_CODE_MAX_LENGTH),
});

const attendeeFields = {
  name: z.string().trim().max(BUYER_NAME_MAX_LENGTH, 'Use a shorter name'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.union([z.literal(''), z.email('Enter an email address like friend@example.com')])),
};

/** Who a ticket is for. Both can be blank, and then it's the buyer's. */
export const ticketAttendeeSchema = z.strictObject(attendeeFields);

type AttendeeSendCheck = { email: string; sendTicket: boolean };

const needsEmailToSend = {
  check: ({ email, sendTicket }: AttendeeSendCheck) => !sendTicket || email !== '',
  params: { path: ['email'], message: 'Add their email to send them this ticket' },
};

/** `position` picks one ticket on a line, so a line of three can go to three people. */
export const checkoutAttendeeSchema = z
  .strictObject({
    checkoutItemId: z.uuid(),
    position: z.number().int().min(0).max(MAX_LINE_QUANTITY),
    ...attendeeFields,
    sendTicket: z.boolean(),
  })
  .refine(needsEmailToSend.check, needsEmailToSend.params);

/** As a checkout line and an order item keep it, until tickets are issued. */
export const lineAttendeeSchema = z.object({
  position: z.number().int(),
  name: z.string(),
  email: z.string(),
  sendTicket: z.boolean(),
});

/** One answer to a whole-order question: `choiceIds` for a choice, and `text` for a typed one. */
export const orderAnswerInputSchema = z.strictObject({
  optionGroupId: z.uuid(),
  choiceIds: z.array(z.uuid()).max(MAX_CHOICES_PER_LINE),
  text: answerTextSchema,
});

export const checkoutDetailsSchema = z
  .strictObject({
    firstName: z.string().trim().min(1, 'Enter your first name').max(BUYER_NAME_MAX_LENGTH),
    lastName: z.string().trim().min(1, 'Enter your last name').max(BUYER_NAME_MAX_LENGTH),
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
    answers: z.array(orderAnswerInputSchema).max(MAX_ORDER_QUESTIONS),
    attendees: z.array(checkoutAttendeeSchema).max(MAX_LINES * MAX_LINE_QUANTITY),
  })
  .refine(({ country, postcode }) => country !== 'GB' || UK_POSTCODE_PATTERN.test(postcode), {
    path: ['postcode'],
    message: 'Enter a postcode like BS1 5TR',
  });

/** A question in the words the buyer saw, and what they said. */
export const answeredQuestionSchema = z.object({ question: z.string(), answer: z.string() });

/** No 0, O, 1, I or L, so a code read off a phone can't be misread. */
export const LOOKUP_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const LOOKUP_CODE_LENGTH = 6;

/** Exported because a privacy request proves an address the same way a ticket lookup does. */
export const lookupEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter an email address like you@example.com'));

export const lookupCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .length(LOOKUP_CODE_LENGTH, `Enter the ${String(LOOKUP_CODE_LENGTH)} characters we emailed`);

export const requestTicketLookupSchema = z.strictObject({
  email: lookupEmailSchema,
  /** The page's, so the code arrives in the language it will be typed into (decision 440). */
  language: z.enum(LANGUAGES).optional(),
});

export const verifyTicketLookupSchema = z.strictObject({
  email: lookupEmailSchema,
  code: lookupCodeSchema,
});

export const ticketLookupResultSchema = z.object({
  orders: z.array(
    z.object({
      code: z.string(),
      status: z.enum(ORDER_STATUSES),
      eventName: z.string(),
      startsAt: z.iso.datetime().nullable(),
      timezone: z.string(),
      venueName: z.string(),
      city: z.string(),
      /** Opens the order, as the link in its email does. Goes in the fragment. */
      token: z.string(),
    }),
  ),
});

export type RequestTicketLookup = z.infer<typeof requestTicketLookupSchema>;
export type VerifyTicketLookup = z.infer<typeof verifyTicketLookupSchema>;
export type TicketLookupResult = z.infer<typeof ticketLookupResultSchema>;

export type TicketAttendee = z.infer<typeof ticketAttendeeSchema>;

export const checkoutLineSchema = z.object({
  id: z.uuid(),
  ticketTypeId: z.uuid(),
  name: z.string(),
  choices: z.array(z.string()),
  /** Only ever shown back to the buyer who gave them. */
  answers: z.array(answeredQuestionSchema),
  /** Only an entry ticket has someone to name. */
  itemType: z.string(),
  attendees: z.array(lineAttendeeSchema),
  quantity: z.number().int(),
  /** All in, for one ticket. */
  unitPrice: moneySchema,
  /** Before any discount, which has its own line. */
  total: moneySchema,
});

/** Asked once for the whole order, with what the buyer has said so far. */
export const checkoutQuestionSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string(),
  type: z.enum(OPTION_GROUP_TYPES),
  isRequired: z.boolean(),
  isSensitive: z.boolean(),
  choices: z.array(z.object({ id: z.uuid(), name: z.string() })),
  choiceIds: z.array(z.uuid()),
  text: z.string(),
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
  questions: z.array(checkoutQuestionSchema),
  /** Null with no code applied, when `discount` is zero. */
  promoCode: orNull(z.string()),
  discount: moneySchema,
  bookingFee: moneySchema,
  total: moneySchema,
  /**
   * The ways this checkout can be paid, in the order to offer them: Stripe alone for pounds and
   * dollars, the wallets set up on this server for rupees (decision 437). Empty when none is.
   */
  paymentProviders: z.array(z.enum(PAYMENT_PROVIDERS)),
  /** Set once the order exists. The confirmation page waits for this. */
  orderCode: orNull(z.string()),
  /** Opens the order's tickets. Null until the order exists. */
  orderToken: orNull(z.string()),
});

export const createdCheckoutSchema = checkoutSchema.extend({
  /** Proves this browser made the checkout. There's no account to check instead. */
  token: z.string(),
});

/** Stripe's Payment Element, in the page, on the organiser's own Stripe account. */
const stripeConfirmationSchema = z.object({
  provider: z.literal('STRIPE'),
  publishableKey: z.string(),
  accountId: z.string(),
  clientSecret: z.string(),
});

/** Khalti's own page, where the buyer pays and from which Khalti sends them back (decision 436). */
const khaltiConfirmationSchema = z.object({
  provider: z.literal('KHALTI'),
  url: z.url(),
});

/**
 * eSewa's own page, which the buyer's browser reaches by posting these signed fields to `url`
 * (decision 437). Nothing reaches eSewa before that, and each set can be posted once.
 */
const esewaConfirmationSchema = z.object({
  provider: z.literal('ESEWA'),
  url: z.url(),
  fields: z.record(z.string(), z.string()),
});

/**
 * How the buyer confirms a payment, which each provider does its own way (decision 434). A new
 * provider is a new member here and a new case in the storefront's payment step.
 */
export const paymentConfirmationSchema = z.discriminatedUnion('provider', [
  stripeConfirmationSchema,
  khaltiConfirmationSchema,
  esewaConfirmationSchema,
]);

/**
 * Which of the checkout's `paymentProviders` the buyer chose. Left out, the first is used, which
 * for pounds and dollars is the only one. The body itself may be left out, as it was before there
 * was a choice to make.
 */
export const startPaymentSchema = z
  .strictObject({
    provider: z.enum(PAYMENT_PROVIDERS).optional(),
    /**
     * The language the buyer is paying in, which may have changed since the checkout was made: a
     * wallet sends them back to it, and their emails are written in it (decision 440).
     */
    language: z.enum(LANGUAGES).optional(),
  })
  .default({});

/** A free order has no payment to make, so it comes back already finished, with no confirmation. */
export const checkoutPaymentSchema = z.object({
  orderCode: orNull(z.string()),
  confirmation: orNull(paymentConfirmationSchema),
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
      /**
       * Which line of the order this ticket was issued for. Carried because the buyer's ticket
       * page lists "Also in your order" by taking the tickets away from the items, and matching
       * those two by *name* would hide any add-on that happened to share a ticket type's name.
       */
      orderItemId: z.uuid(),
      name: z.string(),
      manualCode: z.string(),
      status: z.string(),
      /** Who it's for, which is the buyer unless someone was named. */
      holderName: z.string(),
      /** What the QR code holds. Null once a ticket is void, so it can't be shown at the door. */
      credential: orNull(z.string()),
    }),
  ),
});

export type OrderTickets = z.infer<typeof orderTicketsSchema>;
export type ApplyPromoCode = z.infer<typeof applyPromoCodeSchema>;
export type CheckoutPayment = z.infer<typeof checkoutPaymentSchema>;
export type PaymentConfirmation = z.infer<typeof paymentConfirmationSchema>;
export type StartPayment = z.infer<typeof startPaymentSchema>;
export type CheckoutLineInput = z.infer<typeof checkoutLineInputSchema>;
export type CheckoutQuestion = z.infer<typeof checkoutQuestionSchema>;
export type OrderAnswerInput = z.infer<typeof orderAnswerInputSchema>;
export type CreateCheckoutInput = z.infer<typeof createCheckoutSchema>;
export type CheckoutDetails = z.infer<typeof checkoutDetailsSchema>;
export type CheckoutView = z.infer<typeof checkoutSchema>;
export type CreatedCheckout = z.infer<typeof createdCheckoutSchema>;
