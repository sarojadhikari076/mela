import { z } from 'zod';

/** RFC 5321's longest address a mail server will accept, so nothing longer can be real. */
export const EMAIL_MAX_LENGTH = 254;

/**
 * What no name, address line or reference has any use for: the C0 and C1 control characters (a
 * line break, a tab, a null), the two Unicode line separators and the bidirectional overrides.
 * They end up in email subjects, PDFs, CSV cells and the audit log, where a line break splits a
 * header and an override reorders the text around it. Zero-width joiners stay, because Nepali
 * conjuncts and emoji sequences are written with them.
 */
const NOT_SINGLE_LINE = /[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]/u;

const tooLong = (maxLength: number) => `Use ${String(maxLength)} characters or fewer`;

/**
 * An email address as typed: trimmed, lower-cased and no longer than an address can be. Every
 * input that takes one uses this, so no email reaches the database or the mail provider unbounded.
 */
export const emailInput = (message = 'Enter a valid email address') =>
  z
    .string()
    .trim()
    .toLowerCase()
    .max(EMAIL_MAX_LENGTH, tooLong(EMAIL_MAX_LENGTH))
    .pipe(z.email(message));

/** An email that may be left blank, which is how a form says "none". */
export const optionalEmailInput = (message = 'Enter a valid email address') =>
  z
    .string()
    .trim()
    .toLowerCase()
    .max(EMAIL_MAX_LENGTH, tooLong(EMAIL_MAX_LENGTH))
    .pipe(z.union([z.literal(''), z.email(message)]));

/**
 * Text that is one line, trimmed, and no longer than `maxLength`. Chain `.min(1, …)` for a
 * required one. For names, address lines, a VAT number, a timezone: anything that is a label and
 * never a paragraph.
 */
export const singleLine = (maxLength: number, tooLongMessage = tooLong(maxLength)) =>
  z
    .string()
    .trim()
    .max(maxLength, tooLongMessage)
    .refine((value) => !NOT_SINGLE_LINE.test(value), 'Use one line of text');
