import { createHmac, randomInt } from 'node:crypto';

/**
 * The code a family types to accept a quote (doc 22, P1e), by the same rules as a checkout's phone
 * code (decisions 447 to 455): six digits for a phone's number pad, ten minutes, five tries, three
 * codes a quote, a minute apart.
 */
export const QUOTE_CODE_TTL_MS = 10 * 60 * 1_000;
export const QUOTE_CODE_ATTEMPTS = 5;
export const QUOTE_CODES_PER_QUOTE = 3;
export const QUOTE_CODE_GAP_MS = 60 * 1_000;

const CODE_RANGE = 1_000_000;

/** Six digits, from the operating system's random source. */
export function newQuoteCode(): string {
  return String(randomInt(CODE_RANGE)).padStart(6, '0');
}

type QuoteCodeParts = { quoteId: string; phone: string; code: string };

/** Bound to the quote and the number, so a code proves nothing anywhere else. */
export function hashQuoteCode(secret: string, { quoteId, phone, code }: QuoteCodeParts): string {
  return createHmac('sha256', secret)
    .update(`booking-quote:${quoteId}:${phone}:${code}`)
    .digest('base64url');
}
