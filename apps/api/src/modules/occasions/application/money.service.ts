import {
  MAX_OCCASION_VENDORS,
  MAX_VENDOR_PAYMENTS,
  OCCASION_CURRENCY,
  VENDOR_CATEGORIES,
  isUuid,
  newOccasionVendorSchema,
  newVendorPaymentSchema,
  occasionCan,
  type BudgetLineInput,
  type MoneyTotals,
  type NewOccasionVendor,
  type NewVendorPayment,
  type OccasionBudget,
  type OccasionVendor,
  type OccasionVendorChange,
  type OccasionVendorList,
  type VendorCategory,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { OccasionContext } from '#core/occasion-scope/occasion-context.js';
import { OccasionNotAllowedError } from '#core/occasion-scope/occasion-errors.js';
import { PhoneNotTextableError } from '#core/sms/sms-errors.js';

import { LookupContacts } from '../../ticketing/index.js';
import {
  OccasionVendorLimitError,
  OccasionVendorNotFoundError,
  VendorPaymentLimitError,
  VendorPaymentNotFoundError,
} from '../domain/money-errors.js';
import { OccasionNotPlanningError } from '../domain/occasion-errors.js';
import { MoneyRepository, type VendorRow } from '../infrastructure/money.repository.js';
import { dayOf } from '../infrastructure/occasion-rows.js';
import { OccasionsRepository } from '../infrastructure/occasions.repository.js';

const sum = (values: readonly bigint[]) =>
  Number(values.reduce((total, value) => total + value, 0n));

const paidOf = (vendor: VendorRow) => sum(vendor.payments.map(({ amountMinor }) => amountMinor));

/**
 * A function's money (K1.6, doc 24): its vendors, booked on Mela later or added by hand now, what
 * the family agreed with each and paid them, and its budget by category. `VENDORS` keeps the list;
 * the sums are `MONEY`'s, and a member without it sees the vendors with no amounts.
 */
@Injectable()
export class MoneyService {
  constructor(
    private readonly money: MoneyRepository,
    private readonly occasions: OccasionsRepository,
    private readonly contacts: LookupContacts,
    private readonly context: OccasionContext,
  ) {}

  async vendors(): Promise<OccasionVendorList> {
    const rows = await this.money.vendors();
    const seesMoney = occasionCan(this.context.member, 'MONEY');

    return {
      vendors: rows.map((row) => this.toVendor(row, seesMoney)),
      totals: seesMoney ? await this.totals(rows) : null,
    };
  }

  async addVendor(input: NewOccasionVendor): Promise<OccasionVendor> {
    await this.planning();

    const values = newOccasionVendorSchema.parse(input);

    if (values.agreedMinor !== null) {
      this.assertMoney();
    }

    if ((await this.money.vendorCount()) >= MAX_OCCASION_VENDORS) {
      throw new OccasionVendorLimitError();
    }

    const row = await this.money.addVendor({ ...values, phone: this.phoneOf(values.phone) });

    return this.toVendor(row, occasionCan(this.context.member, 'MONEY'));
  }

  async changeVendor(vendorId: string, change: OccasionVendorChange): Promise<OccasionVendor> {
    await this.planning();
    await this.find(vendorId);

    if (change.agreedMinor !== undefined) {
      this.assertMoney();
    }

    const phone = change.phone === undefined ? {} : { phone: this.phoneOf(change.phone) };
    const row = await this.money.changeVendor(vendorId, { ...change, ...phone });

    return this.toVendor(row, occasionCan(this.context.member, 'MONEY'));
  }

  /** A vendor with payments recorded takes its money with it, which only `MONEY` may do. */
  async removeVendor(vendorId: string): Promise<void> {
    await this.planning();

    const vendor = await this.find(vendorId);

    if (vendor.payments.length > 0) {
      this.assertMoney();
    }

    await this.money.removeVendor(vendor.id);
  }

  async addPayment(vendorId: string, input: NewVendorPayment): Promise<OccasionVendor> {
    await this.planning();

    const vendor = await this.find(vendorId);

    if (vendor.payments.length >= MAX_VENDOR_PAYMENTS) {
      throw new VendorPaymentLimitError();
    }

    await this.money.addPayment(vendor.id, newVendorPaymentSchema.parse(input));

    return this.toVendor(await this.find(vendor.id), true);
  }

  async removePayment(vendorId: string, paymentId: string): Promise<void> {
    await this.planning();

    const vendor = await this.find(vendorId);
    const removed = isUuid(paymentId) ? await this.money.removePayment(vendor.id, paymentId) : 0;

    if (removed === 0) {
      throw new VendorPaymentNotFoundError();
    }
  }

  async budget(): Promise<OccasionBudget> {
    const [rows, lines] = await Promise.all([this.money.vendors(), this.money.lines()]);
    const planned = new Map(lines.map(({ category, plannedMinor }) => [category, plannedMinor]));
    const used = new Set<VendorCategory>([
      ...planned.keys(),
      ...rows.map(({ category }) => category),
    ]);

    return {
      lines: VENDOR_CATEGORIES.filter((category) => used.has(category)).map((category) => {
        const inCategory = rows.filter((row) => row.category === category);
        const plannedMinor = planned.get(category);

        return {
          category,
          plannedMinor: plannedMinor === undefined ? null : Number(plannedMinor),
          agreedMinor: sum(inCategory.map(({ agreedMinor }) => agreedMinor ?? 0n)),
          paidMinor: inCategory.reduce((total, row) => total + paidOf(row), 0),
        };
      }),
      totals: await this.totals(
        rows,
        lines.map(({ plannedMinor }) => plannedMinor),
      ),
    };
  }

  async setLine(
    category: VendorCategory,
    { plannedMinor }: BudgetLineInput,
  ): Promise<OccasionBudget> {
    await this.planning();
    await this.money.setLine(category, plannedMinor);

    return this.budget();
  }

  private async totals(rows: VendorRow[], planned?: readonly bigint[]): Promise<MoneyTotals> {
    const [{ occasion }, lines] = await Promise.all([
      this.occasions.current(),
      planned ? Promise.resolve(null) : this.money.lines(),
    ]);
    const agreedMinor = sum(rows.map(({ agreedMinor }) => agreedMinor ?? 0n));
    const paidMinor = rows.reduce((total, row) => total + paidOf(row), 0);

    return {
      currency: OCCASION_CURRENCY,
      budgetMinor: occasion.budgetMinor === null ? null : Number(occasion.budgetMinor),
      plannedMinor: sum(planned ?? lines?.map(({ plannedMinor }) => plannedMinor) ?? []),
      agreedMinor,
      paidMinor,
      owedMinor: rows.reduce(
        (total, row) => total + Math.max(0, Number(row.agreedMinor ?? 0n) - paidOf(row)),
        0,
      ),
    };
  }

  private toVendor(row: VendorRow, seesMoney: boolean): OccasionVendor {
    return {
      id: row.id,
      category: row.category,
      name: row.name,
      phone: row.phone,
      note: row.note,
      agreedMinor: seesMoney && row.agreedMinor !== null ? Number(row.agreedMinor) : null,
      paidMinor: seesMoney ? paidOf(row) : null,
      payments: seesMoney
        ? row.payments.map((payment) => ({
            id: payment.id,
            amountMinor: Number(payment.amountMinor),
            paidOn: dayOf(payment.paidOn) ?? '',
            method: payment.method,
            note: payment.note,
          }))
        : null,
    };
  }

  /** A Nepali mobile in E.164, or empty for none. */
  private phoneOf(typed: string): string {
    if (typed === '') {
      return '';
    }

    const contact = this.contacts.read({ phone: typed, country: 'NP' });

    if (!('phone' in contact)) {
      throw new PhoneNotTextableError();
    }

    return contact.phone;
  }

  private assertMoney(): void {
    if (!occasionCan(this.context.member, 'MONEY')) {
      throw new OccasionNotAllowedError();
    }
  }

  private async find(vendorId: string): Promise<VendorRow> {
    const vendor = isUuid(vendorId) ? await this.money.vendor(vendorId) : null;

    if (!vendor) {
      throw new OccasionVendorNotFoundError();
    }

    return vendor;
  }

  private async planning(): Promise<void> {
    const { occasion } = await this.occasions.current();

    if (occasion.status !== 'PLANNING') {
      throw new OccasionNotPlanningError();
    }
  }
}
