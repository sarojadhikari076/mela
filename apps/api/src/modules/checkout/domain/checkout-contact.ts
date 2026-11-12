import { createHmac, randomInt } from 'node:crypto';

import {
  isPhoneChannel,
  toNepaliMobile,
  type PhoneChannel,
  type TicketChannel,
} from '@mela/contracts';

import { PhoneChannelNotOfferedError, PhoneNotNepaliError } from './checkout-errors.js';

/** How long a texted code works, and how many guesses it gets (doc 07, "Tickets by phone"). */
export const PHONE_CODE_TTL_MS = 10 * 60 * 1_000;
export const PHONE_CODE_ATTEMPTS = 5;
export const PHONE_CODES_PER_CHECKOUT = 3;
export const PHONE_CODE_GAP_MS = 60 * 1_000;

const CODE_RANGE = 1_000_000;

/**
 * The event's channels as this checkout can use them: a paid channel only where this server can
 * send it, and email when that leaves nothing, so a checkout always has a way to send tickets.
 */
export function offeredChannels(
  channels: readonly TicketChannel[],
  isSmsAvailable: boolean,
): TicketChannel[] {
  const usable = channels.filter((channel) => isSmsAvailable || !isPhoneChannel(channel));

  return usable.length > 0 ? usable : ['EMAIL'];
}

type ContactState = {
  ticketChannels: readonly string[];
  email: string;
  phoneChannel: string | null;
  phoneVerifiedAt: Date | null;
};

/**
 * Whether the order this would make can reach its buyer (decision 448): an email where email is
 * offered, or a proved number on a paid channel the checkout was offered. Checked when payment
 * starts, never only in the browser.
 */
export function hasContact({
  ticketChannels,
  email,
  phoneChannel,
  phoneVerifiedAt,
}: ContactState): boolean {
  const byEmail = ticketChannels.includes('EMAIL') && email !== '';
  const byPhone =
    phoneChannel !== null && ticketChannels.includes(phoneChannel) && phoneVerifiedAt !== null;

  return byEmail || byPhone;
}

type ContactInput = { phone: string; phoneChannel: PhoneChannel | null };

/**
 * The number as the checkout keeps it. With a paid channel it must be a Nepali mobile, stored in
 * one form, so typing it again differently doesn't unprove it.
 */
export function contactOf(
  ticketChannels: readonly string[],
  { phone, phoneChannel }: ContactInput,
): ContactInput {
  if (phoneChannel === null) {
    return { phone, phoneChannel };
  }

  if (!ticketChannels.includes(phoneChannel)) {
    throw new PhoneChannelNotOfferedError();
  }

  const mobile = toNepaliMobile(phone);

  if (!mobile) {
    throw new PhoneNotNepaliError();
  }

  return { phone: mobile, phoneChannel };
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
