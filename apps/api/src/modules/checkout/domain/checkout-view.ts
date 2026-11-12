import { SUPPORTED_CURRENCIES, toPhoneChannel, toTicketChannels } from '@mela/contracts';
import type { CheckoutView, EventView, PaymentProviderId } from '@mela/contracts';
import { inCurrency } from '@mela/pricing';
import { z } from 'zod';

import type { BasketGroup } from '../../catalog/index.js';

import { parseItemAnswers, parseOrderAnswers } from './checkout-answers.js';
import { parseAttendees } from './checkout-attendees.js';
import { priceOf } from './checkout-price.js';

/**
 * The parts of a checkout row this reads. Structural, like `priceOf`'s, because `domain/` holds
 * plain rules and so may not name a Prisma type (doc 05's module boundaries).
 */
type PricedItem = Parameters<typeof priceOf>[0]['items'][number];

type Viewable = Omit<Parameters<typeof priceOf>[0], 'items'> & {
  id: string;
  status: CheckoutView['status'];
  expiresAt: Date;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  ticketChannels: string[];
  phoneChannel: string | null;
  phoneVerifiedAt: Date | null;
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
};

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
}: CheckoutViewArgs): CheckoutView {
  const { id, firstName, lastName, email, phone, ageConfirmed, minimumAge } = record;
  const { addressLine1, addressLine2, city, postcode, country } = record;
  const currency = z.enum(SUPPORTED_CURRENCIES).parse(record.currency);
  const price = priceOf(record);
  const money = inCurrency(currency);
  const hasLapsed = record.status === 'OPEN' && record.expiresAt <= now;
  const answers = parseOrderAnswers(record.orderAnswers);

  return {
    id,
    status: hasLapsed ? 'EXPIRED' : record.status,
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
    ticketChannels: toTicketChannels(record.ticketChannels),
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
    total: money(price.totalMinor),
    paymentProviders: [...paymentProviders],
    orderCode: order?.code ?? null,
    orderToken: order?.token ?? null,
  };
}
