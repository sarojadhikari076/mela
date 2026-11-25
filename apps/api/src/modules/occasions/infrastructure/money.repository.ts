import type { VendorCategory, VendorPaymentMethod } from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { isUniqueViolation } from '#core/database/prisma-errors.js';
import { OccasionContext } from '#core/occasion-scope/occasion-context.js';
import { OccasionPrismaService } from '#core/occasion-scope/occasion-prisma.service.js';

import { dateOf } from './occasion-rows.js';

const WITH_PAYMENTS = {
  include: { payments: { orderBy: [{ paidOn: 'asc' as const }, { createdAt: 'asc' as const }] } },
};

export type VendorRow = Prisma.OccasionVendorGetPayload<typeof WITH_PAYMENTS>;
export type BudgetLineRow = Prisma.BudgetLineGetPayload<object>;

export type VendorWrite = {
  category?: VendorCategory;
  name?: string;
  phone?: string;
  agreedMinor?: number | null;
  note?: string;
};

export type PaymentWrite = {
  amountMinor: number;
  paidOn: string;
  method: VendorPaymentMethod;
  note: string;
};

const big = (minor: number | null | undefined) =>
  minor === undefined ? undefined : minor === null ? null : BigInt(minor);

/** A function's vendors, their payments and its budget (K1.6), through the occasion client. */
@Injectable()
export class MoneyRepository {
  constructor(
    private readonly occasions: OccasionPrismaService,
    private readonly context: OccasionContext,
  ) {}

  vendors(): Promise<VendorRow[]> {
    return this.occasions.client.occasionVendor.findMany({
      ...WITH_PAYMENTS,
      orderBy: [{ category: 'asc' }, { createdAt: 'asc' }],
    });
  }

  vendor(id: string): Promise<VendorRow | null> {
    return this.occasions.client.occasionVendor.findFirst({ ...WITH_PAYMENTS, where: { id } });
  }

  vendorCount(): Promise<number> {
    return this.occasions.client.occasionVendor.count();
  }

  addVendor(vendor: Required<VendorWrite>): Promise<VendorRow> {
    return this.occasions.client.occasionVendor.create({
      ...WITH_PAYMENTS,
      data: {
        occasionId: this.context.occasionId,
        category: vendor.category,
        name: vendor.name,
        phone: vendor.phone,
        agreedMinor: big(vendor.agreedMinor),
        note: vendor.note,
      },
    });
  }

  changeVendor(id: string, change: VendorWrite): Promise<VendorRow> {
    const { agreedMinor, ...rest } = change;

    return this.occasions.client.occasionVendor.update({
      ...WITH_PAYMENTS,
      where: { id },
      data: { ...rest, ...(agreedMinor === undefined ? {} : { agreedMinor: big(agreedMinor) }) },
    });
  }

  async removeVendor(id: string): Promise<void> {
    await this.occasions.client.occasionVendor.deleteMany({ where: { id } });
  }

  async addPayment(vendorId: string, payment: PaymentWrite): Promise<void> {
    await this.occasions.client.vendorPayment.create({
      data: {
        occasionId: this.context.occasionId,
        vendorId,
        amountMinor: BigInt(payment.amountMinor),
        paidOn: dateOf(payment.paidOn) ?? new Date(),
        method: payment.method,
        note: payment.note,
      },
    });
  }

  paymentCount(vendorId: string): Promise<number> {
    return this.occasions.client.vendorPayment.count({ where: { vendorId } });
  }

  async removePayment(vendorId: string, paymentId: string): Promise<number> {
    const { count } = await this.occasions.client.vendorPayment.deleteMany({
      where: { id: paymentId, vendorId },
    });

    return count;
  }

  lines(): Promise<BudgetLineRow[]> {
    return this.occasions.client.budgetLine.findMany({ orderBy: { category: 'asc' } });
  }

  /** Sets a category's planned sum, or takes the line away. */
  async setLine(category: VendorCategory, plannedMinor: number | null): Promise<void> {
    if (plannedMinor === null) {
      await this.occasions.client.budgetLine.deleteMany({ where: { category } });

      return;
    }

    const updated = await this.occasions.client.budgetLine.updateMany({
      where: { category },
      data: { plannedMinor: BigInt(plannedMinor) },
    });

    if (updated.count > 0) {
      return;
    }

    try {
      await this.occasions.client.budgetLine.create({
        data: { occasionId: this.context.occasionId, category, plannedMinor: BigInt(plannedMinor) },
      });
    } catch (error) {
      // Two sets at once: the other made the line, so this one changes it.
      if (!isUniqueViolation(error)) {
        throw error;
      }

      await this.occasions.client.budgetLine.updateMany({
        where: { category },
        data: { plannedMinor: BigInt(plannedMinor) },
      });
    }
  }
}
