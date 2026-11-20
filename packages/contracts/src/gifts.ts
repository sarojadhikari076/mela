import { z } from 'zod';

import { BOOKING_OCCASIONS, calendarDateSchema } from './bookings.js';
import { orNull } from './nullable.js';
import { singleLine } from './text.js';

/**
 * The sagun ledger (doc 22, P2d; decisions 950 to 957): the gifts a family receives at its
 * function, one entry a household, written at the gift table and read by the family alone. Mela
 * records gifts and never collects them (decision 663). No venue route returns any of this (rule 4).
 */

/** Cash and QR side by side, and a gift in kind (gold, a utensil) with no amount, named in its note. */
export const GIFT_METHODS = ['CASH', 'QR', 'GOODS'] as const;
export type GiftMethod = (typeof GIFT_METHODS)[number];

export const GIVER_MAX_LENGTH = 80;
export const GIFT_NOTE_MAX_LENGTH = 120;
/** Rs 1 crore: more than any envelope, and inside a 32-bit integer, as a payment's bound is. */
export const MAX_GIFT_MINOR = 1_000_000_000;
/** How many writes and strikes one send carries: a table offline for an hour, in a few sends. */
export const MAX_GIFT_OPS = 50;
/** A 650-guest wedding is a few hundred households; this bounds what one ledger opens in memory. */
export const MAX_GIFTS_PER_FUNCTION = 2_000;
/** What the family has noted it gave at other households' functions. */
export const MAX_GIVEN_GIFTS = 2_000;
/** How old a proof the ledger accepts (decision 955); the gift table takes any live one. */
export const LEDGER_PROOF_HOURS = 24;
/** How long a gift table keeps writing with no signal, from the last time it reached Mela. */
export const GIFT_TABLE_OFFLINE_HOURS = 12;

const giver = singleLine(GIVER_MAX_LENGTH).min(1, 'Enter who gave it');
const note = orNull(singleLine(GIFT_NOTE_MAX_LENGTH)).transform((value) =>
  value === '' ? null : value,
);
const amountMinor = orNull(z.int().min(1).max(MAX_GIFT_MINOR));

type GiftFields = { method: GiftMethod; amountMinor: number | null; note: string | null };

/** Cash and QR have an amount; a gift in kind has none, and says what it was. */
function checkAmount(gift: GiftFields, context: z.RefinementCtx): void {
  if (gift.method === 'GOODS') {
    if (gift.amountMinor !== null) {
      context.addIssue({
        code: 'custom',
        path: ['amountMinor'],
        message: 'A gift in kind has no amount',
      });
    }

    if (gift.note === null) {
      context.addIssue({ code: 'custom', path: ['note'], message: 'Say what was given' });
    }
  } else if (gift.amountMinor === null) {
    context.addIssue({ code: 'custom', path: ['amountMinor'], message: 'Enter the amount' });
  }
}

const giftFields = { giver, method: z.enum(GIFT_METHODS), amountMinor, note };

/** What the gift table writes: who gave, how much, how, and a note. */
export const giftInputSchema = z.strictObject(giftFields).superRefine(checkAmount);

// ---- The gift table's sends ---------------------------------------------------------------------

/**
 * One entry written at the table, under the key the phone made for it, so a send retried after a
 * lost answer writes it once (decision 953). `writtenAt` is the phone's clock, which the server
 * keeps within the last week.
 */
export const giftWriteSchema = z
  .strictObject({
    op: z.literal('WRITE'),
    key: z.uuid(),
    ...giftFields,
    writtenAt: z.iso.datetime(),
  })
  .superRefine(checkAmount);

/** A mistake struck through, as in a paper book: by whoever wrote it, or anyone with the ledger. */
export const giftStrikeSchema = z.strictObject({ op: z.literal('STRIKE'), key: z.uuid() });

/** What the table has waiting, in the order it was done. */
export const giftOpsSchema = z.strictObject({
  ops: z
    .array(z.discriminatedUnion('op', [giftWriteSchema, giftStrikeSchema]))
    .min(1)
    .max(MAX_GIFT_OPS),
});

export const GIFT_OP_OUTCOMES = ['WRITTEN', 'STRUCK', 'REFUSED'] as const;

/** Each op's outcome, so the phone drops what is done and says what wasn't allowed. */
export const giftOpsResultSchema = z.object({
  results: z.array(z.object({ key: z.uuid(), outcome: z.enum(GIFT_OP_OUTCOMES) })),
});

// ---- The ledger ---------------------------------------------------------------------------------

/**
 * Something earlier between the family and a household, by the household's name as written: a gift
 * received at another of the family's functions, or one the family noted it gave (decision 956).
 */
export const earlierGiftSchema = z.object({
  kind: z.enum(['RECEIVED', 'GIVEN']),
  method: z.enum(GIFT_METHODS),
  amountMinor: orNull(z.int()),
  /** The function's day, or the day the family gave it; null for a function with no day. */
  on: orNull(calendarDateSchema),
  /** The family's own function it was received at; null for one they gave. */
  occasion: orNull(z.enum(BOOKING_OCCASIONS)),
  note: orNull(z.string()),
});

export const giftEntrySchema = z.object({
  id: z.uuid(),
  key: z.uuid(),
  giver: z.string(),
  method: z.enum(GIFT_METHODS),
  amountMinor: orNull(z.int()),
  note: orNull(z.string()),
  writtenAt: z.iso.datetime(),
  /** The delegate who wrote it, by the name the host gave them; null when the host wrote it. */
  writer: orNull(z.string()),
  struck: z.boolean(),
  /** For the host: the household's earlier gifts, newest first. Null for a delegate. */
  earlier: orNull(z.array(earlierGiftSchema)),
});

/** What the live entries add up to. A struck entry counts in nothing but `struck`. */
export const giftTotalsSchema = z.object({
  cashMinor: z.int(),
  qrMinor: z.int(),
  totalMinor: z.int(),
  gifts: z.int(),
  goods: z.int(),
  households: z.int(),
  struck: z.int(),
});

/** What the family noted it gave at another household's function. */
export const givenGiftSchema = z.object({
  id: z.uuid(),
  household: z.string(),
  method: z.enum(GIFT_METHODS),
  amountMinor: orNull(z.int()),
  note: orNull(z.string()),
  givenOn: calendarDateSchema,
});

export const newGivenGiftSchema = z
  .strictObject({
    household: giver,
    method: z.enum(GIFT_METHODS),
    amountMinor,
    note,
    givenOn: calendarDateSchema,
  })
  .superRefine(checkAmount);

/** The function's ledger, for the host and a delegate with `GIFTS`, newest entry first. */
export const giftLedgerSchema = z.object({
  currency: z.string(),
  totals: giftTotalsSchema,
  entries: z.array(giftEntrySchema),
  /** What the family gave at other households' functions: the host's alone, null for a delegate. */
  given: orNull(z.array(givenGiftSchema)),
});

export type GiftInput = z.infer<typeof giftInputSchema>;
export type GiftWrite = z.infer<typeof giftWriteSchema>;
export type GiftStrike = z.infer<typeof giftStrikeSchema>;
export type GiftOps = z.infer<typeof giftOpsSchema>;
export type GiftOp = GiftOps['ops'][number];
export type GiftOpOutcome = (typeof GIFT_OP_OUTCOMES)[number];
export type GiftOpsResult = z.infer<typeof giftOpsResultSchema>;
export type EarlierGift = z.infer<typeof earlierGiftSchema>;
export type GiftEntry = z.infer<typeof giftEntrySchema>;
export type GiftTotals = z.infer<typeof giftTotalsSchema>;
export type GivenGift = z.infer<typeof givenGiftSchema>;
export type NewGivenGift = z.infer<typeof newGivenGiftSchema>;
export type GiftLedger = z.infer<typeof giftLedgerSchema>;
