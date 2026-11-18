import {
  bookingTermsSchema,
  isUuid,
  quoteInputSchema,
  quoteLineSchema,
  type BookingTerms,
  type QuoteInput,
  type QuoteLineView,
} from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { PrismaService } from '#core/database/prisma.service.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import {
  TenantPrismaService,
  type TenantTransaction,
} from '#core/tenancy/tenant-prisma.service.js';

import { QUOTE_CODE_ATTEMPTS, QUOTE_CODES_PER_QUOTE } from '../domain/quote-code.js';

/** What `priceQuote` gave beyond the totals, kept whole as JSON. */
const pricedSchema = z.object({
  lines: z.array(quoteLineSchema),
  plates: z.int(),
  minimumPlates: z.int(),
  hallIncluded: z.boolean(),
  peakName: z.string().nullable(),
});

/** A quote as the services work with it, its JSON read back through the shared schemas. */
export type QuoteRecord = {
  id: string;
  bookingId: string;
  input: QuoteInput;
  lines: QuoteLineView[];
  plates: number;
  minimumPlates: number;
  hallIncluded: boolean;
  peakName: string | null;
  totalMinor: number;
  vatMinor: number;
  vatRateBp: number;
  advanceMinor: number;
  currency: string;
  terms: BookingTerms;
  createdAt: Date;
  textedAt: Date | null;
  replacedAt: Date | null;
  acceptedAt: Date | null;
  /** True when the venue's staff recorded the family's agreement in person (decision 736). */
  acceptedInPerson: boolean;
};

export type NewQuote = Omit<
  QuoteRecord,
  'id' | 'createdAt' | 'textedAt' | 'replacedAt' | 'acceptedAt' | 'acceptedInPerson'
>;

const RECORD = {
  id: true,
  bookingId: true,
  input: true,
  priced: true,
  totalMinor: true,
  vatMinor: true,
  vatRateBp: true,
  advanceMinor: true,
  currency: true,
  terms: true,
  createdAt: true,
  textedAt: true,
  replacedAt: true,
  acceptedAt: true,
  acceptedInPerson: true,
} satisfies Prisma.BookingQuoteSelect;

type RecordRow = Prisma.BookingQuoteGetPayload<{ select: typeof RECORD }>;

function toRecord({ input, priced, terms, currency, ...row }: RecordRow): QuoteRecord {
  return {
    ...row,
    ...pricedSchema.parse(priced),
    currency: currency.trim(),
    input: quoteInputSchema.parse(input),
    terms: bookingTermsSchema.parse(terms),
  };
}

/**
 * A booking's quotes (doc 22, P1e; decisions 699 to 703). One is current at a time: the open one,
 * or the accepted one, which nothing replaces; a partial unique index holds that. The family's
 * code lives on the quote, bound to it and the number, and each of its steps is one conditional
 * statement, so two requests can't spend one attempt twice or send a fourth code.
 */
@Injectable()
export class BookingQuotesRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly root: PrismaService,
    private readonly tenant: TenantContext,
  ) {}

  /**
   * The quote a booking shows: the open one waiting for the family, else the one they agreed, or
   * null before the first. A change after agreement can leave both standing (decision 708).
   */
  async current(bookingId: string, transaction?: TenantTransaction): Promise<QuoteRecord | null> {
    const client = transaction ?? this.prisma.client;
    const rows = await client.bookingQuote.findMany({
      where: { bookingId, replacedAt: null },
      select: RECORD,
    });
    const row = rows.find(({ acceptedAt }) => acceptedAt === null) ?? rows[0];

    return row ? toRecord(row) : null;
  }

  /** The quote the family agreed, which a change prices from, or null before they agree one. */
  async agreed(transaction: TenantTransaction, bookingId: string): Promise<QuoteRecord | null> {
    const row = await transaction.bookingQuote.findFirst({
      where: { bookingId, replacedAt: null, acceptedAt: { not: null } },
      select: RECORD,
    });

    return row && toRecord(row);
  }

  async byId(id: string, transaction?: TenantTransaction): Promise<QuoteRecord | null> {
    if (!isUuid(id)) {
      return null;
    }

    const client = transaction ?? this.prisma.client;
    const row = await client.bookingQuote.findFirst({ where: { id }, select: RECORD });

    return row && toRecord(row);
  }

  /** Which venue a quote is, for a family's request, which arrives with no organisation. */
  async venueOf(id: string): Promise<string | null> {
    if (!isUuid(id)) {
      return null;
    }

    const row = await this.root.bookingQuote.findUnique({
      where: { id },
      select: { organizationId: true },
    });

    return row?.organizationId ?? null;
  }

  /** Replaces the open quote, if any, then writes the new one. */
  async replace(transaction: TenantTransaction, quote: NewQuote, at: Date): Promise<string> {
    await transaction.bookingQuote.updateMany({
      where: { bookingId: quote.bookingId, replacedAt: null, acceptedAt: null },
      data: { replacedAt: at },
    });

    const { lines, plates, minimumPlates, hallIncluded, peakName, input, terms, ...rest } = quote;
    const { id } = await transaction.bookingQuote.create({
      data: {
        ...rest,
        organizationId: this.tenant.organizationId,
        input,
        terms,
        priced: { lines, plates, minimumPlates, hallIncluded, peakName },
      },
      select: { id: true },
    });

    return id;
  }

  /** The family's number on the booking, E.164, or null when they gave none. */
  async phoneFor(transaction: TenantTransaction, bookingId: string): Promise<string | null> {
    const row = await transaction.booking.findFirst({
      where: { id: bookingId },
      select: { familyPhone: true },
    });

    return row?.familyPhone ?? null;
  }

  /** Replaces the open quote, if any: its slot is no longer the booking's. */
  async closeOpen(transaction: TenantTransaction, bookingId: string, at: Date): Promise<void> {
    await transaction.bookingQuote.updateMany({
      where: { bookingId, replacedAt: null, acceptedAt: null },
      data: { replacedAt: at },
    });
  }

  async markTexted(transaction: TenantTransaction, id: string, at: Date): Promise<void> {
    await transaction.bookingQuote.updateMany({ where: { id }, data: { textedAt: at } });
  }

  /** Whether the quote has a code left to send, and the last went before `lastSentBefore`. */
  async mayAskCode(id: string, lastSentBefore: Date): Promise<boolean> {
    const row = await this.prisma.client.bookingQuote.findFirst({
      where: { id },
      select: { codesSent: true, codeSentAt: true },
    });

    return (
      row !== null &&
      row.codesSent < QUOTE_CODES_PER_QUOTE &&
      (row.codeSentAt === null || row.codeSentAt < lastSentBefore)
    );
  }

  /**
   * Keeps a new code for an open quote, within its three codes and a minute after the last.
   * False when the quote has had its codes, or asked too soon.
   */
  async saveCode(
    transaction: TenantTransaction,
    id: string,
    { codeHash, now, expiresAt, lastSentBefore }: SaveCodeArgs,
  ): Promise<boolean> {
    const count = await transaction.$executeRaw`
      UPDATE booking_quote
      SET code_hash = ${codeHash}, code_expires_at = ${expiresAt}, code_attempts = 0,
          codes_sent = codes_sent + 1, code_sent_at = ${now}
      WHERE id = ${id}::uuid AND organization_id = ${this.tenant.organizationId}::uuid
        AND replaced_at IS NULL AND accepted_at IS NULL
        AND codes_sent < ${QUOTE_CODES_PER_QUOTE}
        AND (code_sent_at IS NULL OR code_sent_at < ${lastSentBefore})`;

    return count > 0;
  }

  /** Spends one try, before the code is compared: the hash to compare, or null when none is left. */
  async spendAttempt(
    transaction: TenantTransaction,
    id: string,
    now: Date,
  ): Promise<string | null> {
    const [row] = await transaction.$queryRaw<{ code_hash: string }[]>`
      UPDATE booking_quote SET code_attempts = code_attempts + 1
      WHERE id = ${id}::uuid AND organization_id = ${this.tenant.organizationId}::uuid
        AND code_hash IS NOT NULL AND code_expires_at > ${now}
        AND code_attempts < ${QUOTE_CODE_ATTEMPTS}
      RETURNING code_hash`;

    return row?.code_hash ?? null;
  }

  /**
   * Accepted, and its code spent for good; the quote it changes, if any, is replaced by it
   * (decision 708). False when it wasn't the open quote.
   */
  async accept(
    transaction: TenantTransaction,
    id: string,
    at: Date,
    { inPerson = false }: { inPerson?: boolean } = {},
  ): Promise<boolean> {
    const quote = await transaction.bookingQuote.findFirst({
      where: { id, replacedAt: null, acceptedAt: null },
      select: { bookingId: true },
    });

    if (!quote) {
      return false;
    }

    await transaction.bookingQuote.updateMany({
      where: { bookingId: quote.bookingId, replacedAt: null, acceptedAt: { not: null } },
      data: { replacedAt: at },
    });
    await transaction.bookingQuote.updateMany({
      where: { id },
      data: { acceptedAt: at, acceptedInPerson: inPerson, codeHash: null, codeExpiresAt: null },
    });

    return true;
  }
}

type SaveCodeArgs = { codeHash: string; now: Date; expiresAt: Date; lastSentBefore: Date };
