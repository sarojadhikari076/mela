import { createHmac, randomInt } from 'node:crypto';

import type { PhoneChannel, SmsCountry } from '@mela/contracts';

import { toTextableNumber } from '#core/sms/phone-numbers.js';

import { PhoneChannelNotOfferedError, PhoneNotTextableError } from './checkout-errors.js';

/** How long a texted code works, and how many guesses it gets (doc 07, "Tickets by phone"). */
export const PHONE_CODE_TTL_MS = 10 * 60 * 1_000;
export const PHONE_CODE_ATTEMPTS = 5;
export const PHONE_CODES_PER_CHECKOUT = 3;
export const PHONE_CODE_GAP_MS = 60 * 1_000;

const CODE_RANGE = 1_000_000;

/**
 * What decides whether a checkout may get its tickets by SMS (decision 453): only an order with
 * something to pay, because the buyer pays for it, and only to a number a gateway here texts.
 */
export type SmsOffer = {
  /** What the order costs before any message fee. Zero is a free order, which is email only. */
  payableMinor: number;
  canText: (phone: string) => boolean;
};

type ContactState = {
  email: string;
  phoneChannel: string | null;
  phoneVerifiedAt: Date | null;
};

/**
 * Whether the order this would make can reach its buyer: an email, or a number proved on a paid
 * channel the order can still have. Checked when payment starts, never only in the browser.
 */
export function hasContact(
  { email, phoneChannel, phoneVerifiedAt }: ContactState,
  { payableMinor }: Pick<SmsOffer, 'payableMinor'>,
): boolean {
  return email !== '' || (phoneChannel !== null && phoneVerifiedAt !== null && payableMinor > 0);
}

type ContactInput = {
  phone: string;
  /** The country the phone field was set to, which a number typed without `+` is read in. */
  phoneCountry?: SmsCountry | undefined;
  phoneChannel: PhoneChannel | null;
};

type Contact = { phone: string; phoneChannel: PhoneChannel | null };

/**
 * The number as the checkout keeps it. A mobile Mela can text is kept in one form, E.164, so
 * typing it again differently, or unticking SMS and ticking it again, doesn't unprove it, and an
 * organiser reads every such number the same way. With a paid channel it must be one, and the
 * channel must be offered; without one, any number is kept as typed.
 */
export function contactOf(
  { phone, phoneCountry, phoneChannel }: ContactInput,
  offer: SmsOffer,
): Contact {
  const textable = phoneCountry ? toTextableNumber(phone, phoneCountry) : null;

  if (phoneChannel === null) {
    return { phone: textable ?? phone, phoneChannel };
  }

  if (!textable) {
    throw new PhoneNotTextableError();
  }

  if (offer.payableMinor === 0 || !offer.canText(textable)) {
    throw new PhoneChannelNotOfferedError();
  }

  return { phone: textable, phoneChannel };
}

/** Six digits, from the operating system's random source, so a phone's number pad can type it. */
export function newPhoneCode(): string {
  return String(randomInt(CODE_RANGE)).padStart(6, '0');
}

type PhoneCodeParts = { checkoutId: string; phone: string; code: string };

/** Bound to the checkout and the number, so a code proves nothing anywhere else. */
export function hashPhoneCode(secret: string, { checkoutId, phone, code }: PhoneCodeParts): string {
  return createHmac('sha256', secret)
    .update(`checkout-phone:${checkoutId}:${phone}:${code}`)
    .digest('base64url');
}
