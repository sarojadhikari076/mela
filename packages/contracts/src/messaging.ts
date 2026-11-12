import { z } from 'zod';

import { smsNumberFields } from './phone.js';

/**
 * The channels a buyer can pay to get their tickets on, beside email, which is free (decision 453).
 * WhatsApp and Viber join in slice 8c, once Mela has accounts for them (decision 449). The
 * database holds the same list.
 */
export const PHONE_CHANNELS = ['SMS'] as const;

export type PhoneChannel = (typeof PHONE_CHANNELS)[number];

export function toPhoneChannel(stored: string | null): PhoneChannel | null {
  return stored === null ? null : z.enum(PHONE_CHANNELS).parse(stored);
}

/** The number the code goes to, and the channel the buyer picked for their tickets. */
export const phoneCodeRequestSchema = z.strictObject({
  ...smsNumberFields,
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
