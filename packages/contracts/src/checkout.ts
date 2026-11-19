import { z } from 'zod';

import { moneySchema, OPTION_GROUP_TYPES } from './catalog.js';
import { COUNTRY_CODES } from './countries.js';
import { orderInvoiceSchema } from './invoices.js';
import { LANGUAGES } from './languages.js';
import { MAX_ANSWER_LENGTH } from './limits.js';
import { PHONE_CHANNELS } from './messaging.js';
import { orNull } from './nullable.js';
import { PAID_WITH, PAYMENT_PROVIDERS } from './payments.js';
import { phoneSchema, SMS_COUNTRY_CODES } from './phone.js';
import { PROMO_CODE_MAX_LENGTH } from './promotion.js';
import { optionalEmailInput, singleLine } from './text.js';

const MAX_LINES = 20;
const MAX_LINE_QUANTITY = 50;
const MAX_CHOICES_PER_LINE = 20;
const MAX_ORDER_QUESTIONS = 50;
export const BUYER_NAME_MAX_LENGTH = 100;
export const ADDRESS_LINE_MAX_LENGTH = 200;
export const POSTCODE_MAX_LENGTH = 12;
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
/** Loose on purpose: every refusal gets the same answer, including for nonsense. */
export const applyPromoCodeSchema = z.strictObject({
  code: z.string().trim().min(1).max(PROMO_CODE_MAX_LENGTH),
});

const attendeeFields = {
  name: singleLine(BUYER_NAME_MAX_LENGTH, 'Use a shorter name'),
  email: optionalEmailInput('Enter an email address like friend@example.com'),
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
    firstName: singleLine(BUYER_NAME_MAX_LENGTH).min(1, 'Enter your first name'),
    lastName: singleLine(BUYER_NAME_MAX_LENGTH).min(1, 'Enter your last name'),
    /**
     * Blank only for a buyer who proved a phone to get their tickets on instead (decision 453).
     * Whether that phone counts depends on the order, so starting a payment decides.
     */
    email: optionalEmailInput('Enter an email address like you@example.com'),
    /** Optional beside an email (decision 599). Tickets by SMS need it, and need it proved. */
    phone: z.union([z.literal(''), phoneSchema]),
    /** The country the phone field was set to, which a number to text is read in (decision 454). */
    phoneCountry: z.enum(SMS_COUNTRY_CODES).optional(),
    /** The paid channel the buyer wants their tickets on, or null for email alone (decision 453). */
    phoneChannel: z.enum(PHONE_CHANNELS).nullable().optional(),
    /**
     * Given only by a buyer who wants an address on their invoice (decision 599). Blank
     * otherwise, and then the town and postcode are too: an address is a whole one or none.
     */
    addressLine1: singleLine(ADDRESS_LINE_MAX_LENGTH),
    addressLine2: singleLine(ADDRESS_LINE_MAX_LENGTH),
    city: singleLine(ADDRESS_LINE_MAX_LENGTH),
    /** Required and checked only for a UK address: many Nepali buyers don't know theirs (450). */
    postcode: singleLine(POSTCODE_MAX_LENGTH).toUpperCase(),
    country: z.enum(COUNTRY_CODES),
    ageConfirmed: z.boolean(),
    answers: z.array(orderAnswerInputSchema).max(MAX_ORDER_QUESTIONS),
    attendees: z.array(checkoutAttendeeSchema).max(MAX_LINES * MAX_LINE_QUANTITY),
  })
  .superRefine(({ addressLine1, addressLine2, city, country, postcode }, context) => {
    const refuse = (field: string, message: string) => {
      context.addIssue({ code: 'custom', path: [field], message });
    };

    if (addressLine1 === '') {
      if (addressLine2 !== '' || city !== '' || postcode !== '') {
        refuse('addressLine1', 'Enter the first line of your address');
      }

      return;
    }

    if (city === '') {
      refuse('city', 'Enter your town or city');
    }

    if (country === 'GB' && !UK_POSTCODE_PATTERN.test(postcode)) {
      refuse('postcode', postcode === '' ? 'Enter your postcode' : 'Enter a postcode like BS1 5TR');
    }
  });

/** A question in the words the buyer saw, and what they said. */
export const answeredQuestionSchema = z.object({ question: z.string(), answer: z.string() });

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
  /**
   * What getting the tickets by SMS would cost, and the countries this server can text. Null when
   * SMS isn't offered: on a free order, or where no gateway is set up (decision 453).
   */
  sms: orNull(
    z.object({
      countries: z.array(z.enum(SMS_COUNTRY_CODES)),
      /** The event currency's own country, where the phone field starts and the fee is lower. */
      homeCountry: orNull(z.enum(SMS_COUNTRY_CODES)),
      feeAtHome: moneySchema,
      feeAbroad: moneySchema,
    }),
  ),
  phoneChannel: z.enum(PHONE_CHANNELS).nullable(),
  /** Whether the buyer has proved `phone` with a code, which a paid channel needs. */
  isPhoneVerified: z.boolean(),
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
  /** SMS delivery, which the buyer chose and pays for. Zero when they didn't (decision 453). */
  messageFee: moneySchema,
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
  /** Who sold the tickets, which the buyer's page says under their order (decision 866). */
  organiserName: z.string(),
  /** How it was paid, or null for a free order or a guest's (decision 866). */
  paidWith: orNull(z.enum(PAID_WITH)),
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
  /** Its tax invoice, for a rupee order an organiser with a PAN sold (decision 468). */
  invoice: orderInvoiceSchema.nullable(),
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
