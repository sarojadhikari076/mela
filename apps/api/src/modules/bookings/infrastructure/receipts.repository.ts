import { isUuid, PAYMENT_METHODS } from '@mela/contracts';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { PrismaService } from '#core/database/prisma.service.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import type { TenantTransaction } from '#core/tenancy/tenant-prisma.service.js';

import type { ReceiptFacts } from '../domain/receipt.js';

/** What a receipt says, as it was issued, read back from its JSON (decision 723). */
const storedFactsSchema = z.object({
  venueName: z.string(),
  fiscalYear: z.string(),
  number: z.int(),
  amountMinor: z.int(),
  currency: z.string(),
  method: z.enum(PAYMENT_METHODS),
  reference: z.string().nullable(),
  venueBillNumber: z.string().nullable(),
  receivedFrom: z.string(),
  cashierName: z.string(),
  bookingCode: z.string(),
  hallName: z.string(),
  functionOn: z.string(),
  paidToDateMinor: z.int(),
  balanceMinor: z.int().nullable(),
}) satisfies z.ZodType<Omit<ReceiptFacts, 'voided' | 'receivedAt'>>;

type VoidArgs = { at: Date; reason: string };

export type NewReceipt = {
  bookingId: string;
  paymentId: string;
  fiscalYear: string;
  number: number;
  amountMinor: number;
  issuedAt: Date;
  facts: Omit<ReceiptFacts, 'voided' | 'receivedAt'>;
};

/** What the family's link reads: the receipt's facts as issued, and whether it was voided since. */
export type StoredReceipt = {
  facts: Omit<ReceiptFacts, 'voided' | 'receivedAt'>;
  issuedAt: Date;
  voidedAt: Date | null;
  voidReason: string | null;
};

/**
 * `receipt`, owned by the bookings module (decisions 664 and 723): append-only but for being
 * voided once, which a trigger holds. The family's link reads one by id with the plain client,
 * because it carries no organisation; its signed key is what proves it may.
 */
@Injectable()
export class ReceiptsRepository {
  constructor(
    private readonly root: PrismaService,
    private readonly tenant: TenantContext,
  ) {}

  async create(transaction: TenantTransaction, receipt: NewReceipt): Promise<string> {
    const { id } = await transaction.receipt.create({
      data: {
        ...receipt,
        organizationId: this.tenant.organizationId,
        facts: { ...receipt.facts },
      },
      select: { id: true },
    });

    return id;
  }

  async void(
    transaction: TenantTransaction,
    paymentId: string,
    { at, reason }: VoidArgs,
  ): Promise<void> {
    await transaction.receipt.updateMany({
      where: { paymentId, voidedAt: null },
      data: { voidedAt: at, voidReason: reason },
    });
  }

  async find(id: string): Promise<StoredReceipt | null> {
    if (!isUuid(id)) {
      return null;
    }

    const row = await this.root.receipt.findUnique({
      where: { id },
      select: { facts: true, issuedAt: true, voidedAt: true, voidReason: true },
    });

    return row && { ...row, facts: storedFactsSchema.parse(row.facts) };
  }
}
