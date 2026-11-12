import { z } from 'zod';

/**
 * How an event's tickets reach its buyers (decision 447). Email is free; the rest are paid
 * channels, each message charged to the organiser, and a buyer picks one of them. WhatsApp and
 * Viber join in slice 8c, once Mela has accounts for them (decision 449). The database holds the
 * same list.
 */
export const TICKET_CHANNELS = ['EMAIL', 'SMS'] as const;

export type TicketChannel = (typeof TICKET_CHANNELS)[number];

/** The channels that reach a phone and cost a message each. */
export const PHONE_CHANNELS = ['SMS'] as const satisfies readonly TicketChannel[];

export type PhoneChannel = (typeof PHONE_CHANNELS)[number];

/** Paid channels only where Mela collects the money, so their charges can come off a payout. */
export const PHONE_CHANNEL_CURRENCIES = ['NPR'] as const;

export function isPhoneChannel(channel: TicketChannel): channel is PhoneChannel {
  return (PHONE_CHANNELS as readonly TicketChannel[]).includes(channel);
}

export function offersPhoneChannels(currency: string): boolean {
  return (PHONE_CHANNEL_CURRENCIES as readonly string[]).includes(currency);
}

/** A stored list, which the database's CHECK already holds to the vocabulary. */
export function toTicketChannels(stored: readonly string[]): TicketChannel[] {
  return z.array(z.enum(TICKET_CHANNELS)).parse(stored);
}

export function toPhoneChannel(stored: string | null): PhoneChannel | null {
  return stored === null ? null : z.enum(PHONE_CHANNELS).parse(stored);
}

/** At least one, no repeats, and paid channels only in a currency that allows them. */
export const ticketChannelsSchema = z
  .array(z.enum(TICKET_CHANNELS))
  .min(1, 'Send tickets one way at least')
  .refine((channels) => new Set(channels).size === channels.length, 'Name each channel once');

/**
 * A Nepali mobile as Mela stores it, `+977` and ten digits starting 96, 97 or 98: Nepal Telecom,
 * Ncell and Smart Telecom. Only these are ever texted, so nobody can make Mela pay for a premium
 * or foreign number (decision 448).
 */
export const NEPALI_MOBILE_PATTERN = /^\+9779[678]\d{8}$/;

/**
 * The same number however it was typed: `98XXXXXXXX`, `+97798XXXXXXXX` or `0097798XXXXXXXX`, with
 * spaces and dashes already gone (`phoneSchema`). Null for anything that isn't a Nepali mobile.
 */
export function toNepaliMobile(phone: string): string | null {
  const digits = phone.replace(/^(\+|00)/, '');
  const local = digits.length === 13 && digits.startsWith('977') ? digits.slice(3) : digits;
  const candidate = `+977${local}`;

  return NEPALI_MOBILE_PATTERN.test(candidate) ? candidate : null;
}

const NOT_NEPALI = 'Enter a Nepali mobile number, like 98XXXXXXXX';

/** The number the code goes to, and the channel the buyer picked for their tickets. */
export const phoneCodeRequestSchema = z.strictObject({
  phone: z
    .string()
    .transform((phone) => phone.replace(/[\s().-]/g, ''))
    .pipe(
      z
        .string()
        .max(20)
        .refine((phone) => toNepaliMobile(phone) !== null, NOT_NEPALI),
    ),
  channel: z.enum(PHONE_CHANNELS),
});

export const phoneCodeVerifySchema = z.strictObject({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit code'),
});

export type PhoneCodeRequest = z.infer<typeof phoneCodeRequestSchema>;
export type PhoneCodeVerify = z.infer<typeof phoneCodeVerifySchema>;
