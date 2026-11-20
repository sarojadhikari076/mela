import { z } from 'zod';

import { BOOKING_OCCASIONS, calendarDateSchema } from './bookings.js';
import { IMAGE_CONTENT_TYPES, MAX_IMAGE_BYTES } from './media.js';
import { orNull } from './nullable.js';
import { singleLine } from './text.js';

/**
 * The page from abroad (doc 22, P2e; decisions 958 to 965): a family's public page for relatives
 * who can't come, opened by a link of its own. The function by name, day and venue, the family's
 * own livestream link, how to send sagun to the family directly, and the blessings the host lets
 * through, which the hall's screen shows. Never money, guests or anyone's number. Mela hosts no
 * video and collects no money (decisions 663 and 666).
 */

/** The page's link key: 16 random bytes, base64url, so the link is the only way to the page. */
export const ABROAD_KEY_PATTERN = /^[\w-]{22}$/;

export const BLESSING_NAME_MAX_LENGTH = 60;
export const BLESSING_MESSAGE_MAX_LENGTH = 300;
export const SAGUN_NOTE_MAX_LENGTH = 500;
export const STREAM_URL_MAX_LENGTH = 300;
/** A function's blessings, waiting, shown and hidden: far more than a wedding gets. */
export const MAX_BLESSINGS = 500;
/** The newest blessings the page and the hall screen show. */
export const SHOWN_BLESSINGS = 100;

/**
 * Where a family's stream may be (decision 960): YouTube and Facebook, which families already
 * stream on, and only over https. Anything else would make the family's page a link to anywhere.
 */
export const STREAM_HOSTS = [
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'facebook.com',
  'www.facebook.com',
  'm.facebook.com',
  'web.facebook.com',
  'fb.watch',
] as const;

/** The stream's address, if it is on an allowed host over https with no one's sign-in in it. */
export function streamUrlOf(text: string): string | null {
  try {
    const url = new URL(text.trim());
    const isAllowed = (STREAM_HOSTS as readonly string[]).includes(url.hostname.toLowerCase());

    return url.protocol === 'https:' && isAllowed && url.username === '' && url.password === ''
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

/**
 * Text that may run over a few lines, such as bank details: trimmed, line endings made `\n`, and
 * none of the control or direction characters `singleLine` refuses besides the line break.
 */
const NOT_TEXT = /[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]/u;

const textBlock = (maxLength: number) =>
  z
    .string()
    .transform((value) => value.replaceAll('\r\n', '\n').trim())
    .pipe(
      z
        .string()
        .max(maxLength, `Use ${String(maxLength)} characters or fewer`)
        .refine((value) => !NOT_TEXT.test(value.replaceAll('\n', '')), 'Use plain text'),
    );

const streamUrl = orNull(
  z
    .string()
    .trim()
    .max(STREAM_URL_MAX_LENGTH)
    .refine(
      (value) => value === '' || streamUrlOf(value) !== null,
      'Paste a YouTube or Facebook link',
    ),
).transform((value) => (value === null || value === '' ? null : streamUrlOf(value)));

// ---- The host's side ----------------------------------------------------------------------------

/** What the host sets: whether the page is open, the stream's link and how to send sagun. */
export const abroadSettingsInputSchema = z.strictObject({
  isOpen: z.boolean(),
  streamUrl,
  sagunNote: orNull(textBlock(SAGUN_NOTE_MAX_LENGTH)).transform((value) =>
    value === '' ? null : value,
  ),
});

/** A blessing waits for the host; shown, it is on the page and the hall's screen; hidden, nowhere. */
export const BLESSING_STATUSES = ['PENDING', 'SHOWN', 'HIDDEN'] as const;
export type BlessingStatus = (typeof BLESSING_STATUSES)[number];

export const blessingDecisionSchema = z.strictObject({ status: z.enum(['SHOWN', 'HIDDEN']) });

export const blessingSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  message: z.string(),
  status: z.enum(BLESSING_STATUSES),
  createdAt: z.iso.datetime(),
});

/** The page as its host manages it: waiting blessings first, then the newest. */
export const abroadSettingsSchema = z.object({
  isOpen: z.boolean(),
  /** The link's key, made the first time the host saves; null before. */
  key: orNull(z.string()),
  streamUrl: orNull(z.string()),
  sagunNote: orNull(z.string()),
  sagunQrUrl: orNull(z.string()),
  blessings: z.array(blessingSchema),
});

/** The family's own QR image, uploaded the way an event's images are (decision 963). */
export const sagunQrUploadInputSchema = z.strictObject({
  contentType: z.enum(IMAGE_CONTENT_TYPES),
  sizeBytes: z.int().min(1).max(MAX_IMAGE_BYTES),
});

export const sagunQrUploadSchema = z.object({
  uploadId: z.uuid(),
  uploadUrl: z.string(),
  uploadHeaders: z.record(z.string(), z.string()),
  expiresAt: z.iso.datetime(),
});

// ---- The public side ----------------------------------------------------------------------------

/** A guest's blessing: a name and a few words, held for the host to let through (decision 961). */
export const blessingInputSchema = z.strictObject({
  name: singleLine(BLESSING_NAME_MAX_LENGTH).min(1, 'Enter your name'),
  message: textBlock(BLESSING_MESSAGE_MAX_LENGTH).pipe(z.string().min(1, 'Write a blessing')),
  botCheckToken: z.string().max(2_048).optional(),
});

export const shownBlessingSchema = z.object({
  name: z.string(),
  message: z.string(),
  at: z.iso.datetime(),
});

/**
 * The page from abroad, as anyone with its link reads it (decision 959): the function by its
 * family, occasion, day, venue and starting time, the stream, how to send sagun, and the shown
 * blessings. No money, guests, hall, delegates or booking id.
 */
export const abroadPageSchema = z.object({
  familyName: z.string(),
  occasion: z.enum(BOOKING_OCCASIONS),
  /** The day in Nepal; the page writes it in Bikram Sambat with AD beside it. */
  date: orNull(calendarDateSchema),
  venueName: z.string(),
  /** When the function starts, in minutes after midnight in Nepal. */
  startMinute: orNull(z.int()),
  streamUrl: orNull(z.string()),
  sagun: orNull(z.object({ note: orNull(z.string()), qrUrl: orNull(z.string()) })),
  blessings: z.array(shownBlessingSchema),
  /** False once the page holds as many blessings as it takes. */
  takesBlessings: z.boolean(),
});

/** What the hall's screen cycles through: the family's name and its shown blessings. */
export const hallScreenSchema = z.object({
  familyName: z.string(),
  occasion: z.enum(BOOKING_OCCASIONS),
  blessings: z.array(shownBlessingSchema),
});

export type AbroadSettingsInput = z.infer<typeof abroadSettingsInputSchema>;
export type AbroadSettings = z.infer<typeof abroadSettingsSchema>;
export type BlessingDecision = z.infer<typeof blessingDecisionSchema>;
export type BlessingView = z.infer<typeof blessingSchema>;
export type BlessingInput = z.infer<typeof blessingInputSchema>;
export type ShownBlessing = z.infer<typeof shownBlessingSchema>;
export type AbroadPage = z.infer<typeof abroadPageSchema>;
export type HallScreen = z.infer<typeof hallScreenSchema>;
export type SagunQrUploadInput = z.infer<typeof sagunQrUploadInputSchema>;
export type SagunQrUpload = z.infer<typeof sagunQrUploadSchema>;
