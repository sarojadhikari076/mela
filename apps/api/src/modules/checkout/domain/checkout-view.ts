import { homeSmsCountryOf, SUPPORTED_CURRENCIES, toPhoneChannel } from '@mela/contracts';
import type {
  CheckoutView,
  CurrencyCode,
  EventView,
  PaymentProviderId,
  SmsCountry,
} from '@mela/contracts';
import { inCurrency, type PriceResult } from '@mela/pricing';
import { z } from 'zod';

import type { BasketGroup } from '../../catalog/index.js';

import { parseItemAnswers, parseOrderAnswers } from './checkout-answers.js';
import { parseAttendees } from './checkout-attendees.js';
import { payableOf, priceOf } from './checkout-price.js';

/**
 * The parts of a checkout row this reads. Structural, like `priceOf`'s, because `domain/` holds
 * plain rules and so may not name a Prisma type (doc 05's module boundaries).
 */
type PricedItem = Parameters<typeof priceOf>[0]['items'][number];

type Viewable = Omit<Parameters<typeof priceOf>[0], 'items'> & {
  id: string;
  /** The row's own, which has one the buyer never sees: a refund claimed but not yet sent. */
  status: CheckoutView['status'] | 'REFUNDING';
  expiresAt: Date;
  firstName: string;
  lastName: string;
  email: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  postcode: string;
  country: string;
  ageConfirmed: boolean;
  minimumAge: number | null;
  promoCode: string | null;
  orderAnswers: unknown;
  items: (PricedItem & {
    id: string;
    name: string;
    choiceNames: string[];
    answers: unknown;
    itemType: CheckoutView['lines'][number]['itemType'];
    attendees: unknown;
  })[];
};

export type CheckoutViewArgs = {
  record: Viewable;
  event: EventView;
  /** Already signed, because only the caller holds the ticket secret. Null until it is paid. */
  order: { code: string; token: string } | null;
  questions: readonly BasketGroup[];
  /** The server's clock, so an expired hold reads as expired however the browser's clock is set. */
  now: Date;
  /** What the buyer may pay with, from the providers set up for its currency (decision 437). */
  paymentProviders: readonly PaymentProviderId[];
  /** The countries this server can text, which SMS is offered to (decision 454). */
  smsCountries: readonly SmsCountry[];
};

/**
 * What SMS would cost this order, or null where it isn't offered: a free order has no payment to
 * add the fee to (decision 453), and a server with no gateway texts nobody.
 */
function smsOf(
  currency: CurrencyCode,
  { smsFeeHomeMinor: feeAtHome, smsFeeAbroadMinor: feeAbroad }: Viewable,
  price: PriceResult,
  countries: readonly SmsCountry[],
): CheckoutView['sms'] {
  if (
    payableOf(price) === 0 ||
    countries.length === 0 ||
    feeAtHome === null ||
    feeAbroad === null
  ) {
    return null;
  }

  const money = inCurrency(currency);

  return {
    countries: [...countries],
    homeCountry: homeSmsCountryOf(currency),
    feeAtHome: money(feeAtHome),
    feeAbroad: money(feeAbroad),
  };
}

/**
 * One checkout as a buyer's page reads it: the basket priced by `priceOf`, the questions with the
 * answers already given, and the status the server believes. Pure, so a test can check what a
 * buyer would see without a database or a renderer.
 */
export function toCheckoutView({
  record,
  event,
  order,
  questions,
  now,
  paymentProviders,
  smsCountries,
}: CheckoutViewArgs): CheckoutView {
  const { id, firstName, lastName, email, phone, ageConfirmed, minimumAge } = record;
  const { addressLine1, addressLine2, city, postcode, country } = record;
  const currency = z.enum(SUPPORTED_CURRENCIES).parse(record.currency);
  const price = priceOf(record);
  const money = inCurrency(currency);
  const answers = parseOrderAnswers(record.orderAnswers);

  return {
    id,
    status: buyerStatus(record, now),
    eventSlug: event.slug,
    eventName: event.name,
    event: {
      startsAt: event.startsAt,
      timezone: event.timezone,
      venueName: event.venueName,
      city: event.city,
      coverImageUrl: event.coverImageUrl,
    },
    expiresAt: record.expiresAt.toISOString(),
    firstName,
    lastName,
    email,
    phone,
    sms: smsOf(currency, record, price, smsCountries),
    phoneChannel: toPhoneChannel(record.phoneChannel),
    isPhoneVerified: record.phoneVerifiedAt !== null,
    addressLine1,
    addressLine2,
    city,
    postcode,
    country,
    ageConfirmed,
    minimumAge,
    lines: record.items.map((item, index) => {
      return {
        id: item.id,
        ticketTypeId: item.ticketTypeId,
        name: item.name,
        choices: item.choiceNames,
        answers: parseItemAnswers(item.answers).map(({ question, answer }) => ({
          question,
          answer,
        })),
        itemType: item.itemType,
        attendees: parseAttendees(item.attendees),
        quantity: item.quantity,
        unitPrice: money(item.unitPriceMinor),
        total: money(price.lines[index]?.subtotalMinor ?? 0),
      };
    }),
    questions: questions.map((group) => {
      const given = answers.find(({ optionGroupId }) => optionGroupId === group.id);

      return {
        id: group.id,
        name: group.name,
        description: group.description,
        type: group.type,
        isRequired: group.isRequired,
        isSensitive: group.isSensitive,
        choices: group.choices.map(({ id: choiceId, name }) => ({ id: choiceId, name })),
        choiceIds: given?.choiceIds ?? [],
        text: given?.text ?? '',
      };
    }),
    promoCode: record.promoCode,
    discount: money(price.discountMinor),
    bookingFee: money(price.buyerFeeMinor),
    messageFee: money(price.messageFeeMinor),
    total: money(price.totalMinor),
    paymentProviders: [...paymentProviders],
    orderCode: order?.code ?? null,
    orderToken: order?.token ?? null,
  };
}

/**
 * The status as the buyer reads it: a lapsed hold is over, and a refund claimed is a refund, since
 * the money is on its way back either way (decision 732).
 */
function buyerStatus(
  { status, expiresAt }: Pick<Viewable, 'status' | 'expiresAt'>,
  now: Date,
): CheckoutView['status'] {
  if (status === 'REFUNDING') {
    return 'REFUNDED';
  }

  return status === 'OPEN' && expiresAt <= now ? 'EXPIRED' : status;
}
