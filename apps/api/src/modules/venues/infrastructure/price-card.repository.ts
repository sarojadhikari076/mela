import {
  bookingTermsSchema,
  isUuid,
  type BookingTerms,
  type BookingTermsInput,
  type MenuPackageInput,
  type MenuPackageView,
  type PeakPriceInput,
  type PeakPriceView,
  type VenueAddOnInput,
  type VenueAddOnView,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { TenantContext } from '#core/tenancy/tenant-context.js';
import {
  TenantPrismaService,
  type TenantTransaction,
} from '#core/tenancy/tenant-prisma.service.js';

const IN_USE = { archivedAt: null } as const;

const PACKAGE_VIEW = {
  id: true,
  name: true,
  pricePerPlateMinor: true,
  minimumPlates: true,
  includesHall: true,
  menu: true,
} as const;

const ADD_ON_VIEW = { id: true, name: true, priceMinor: true, per: true } as const;

const PEAK_PRICE_VIEW = {
  id: true,
  name: true,
  appliesTo: true,
  months: true,
  upliftBp: true,
  minimumPlates: true,
} as const;

const TERMS_VIEW = {
  advanceBp: true,
  balanceDueDays: true,
  holdDays: true,
  guaranteeDays: true,
  cancellation: true,
  notes: true,
} as const;

/**
 * A venue's prices: per-plate packages and their menus, add-ons, peak prices and its booking terms
 * (decisions 673 and 674). Packages and add-ons are archived, since a quote will name them; a peak
 * price is deleted, since a quote keeps the uplift it used. A quote snapshots all of it (P1e).
 */
@Injectable()
export class PriceCardRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly tenant: TenantContext,
  ) {}

  // Each read takes `transaction` when it runs inside one, so it uses that connection.

  packages(transaction?: TenantTransaction): Promise<MenuPackageView[]> {
    return (transaction ?? this.prisma.client).menuPackage.findMany({
      where: IN_USE,
      orderBy: [{ pricePerPlateMinor: 'asc' }, { id: 'asc' }],
      select: PACKAGE_VIEW,
    });
  }

  addOns(transaction?: TenantTransaction): Promise<VenueAddOnView[]> {
    return (transaction ?? this.prisma.client).venueAddOn.findMany({
      where: IN_USE,
      orderBy: { id: 'asc' },
      select: ADD_ON_VIEW,
    });
  }

  peakPrices(transaction?: TenantTransaction): Promise<PeakPriceView[]> {
    return (transaction ?? this.prisma.client).peakPrice.findMany({
      orderBy: { id: 'asc' },
      select: PEAK_PRICE_VIEW,
    });
  }

  /** Null until the venue saves its terms. The list is the shared schema's, read back through it. */
  async terms(transaction?: TenantTransaction): Promise<BookingTerms | null> {
    const row = await (transaction ?? this.prisma.client).bookingTerms.findFirst({
      select: TERMS_VIEW,
    });

    return row && bookingTermsSchema.parse(row);
  }

  createPackage(transaction: TenantTransaction, input: MenuPackageInput) {
    return transaction.menuPackage.create({
      data: { ...input, organizationId: this.tenant.organizationId },
      select: PACKAGE_VIEW,
    });
  }

  async updatePackage(transaction: TenantTransaction, id: string, input: MenuPackageInput) {
    // Only a uuid can name a row, so anything else is simply not found.
    const { count } = isUuid(id)
      ? await transaction.menuPackage.updateMany({ where: { id, ...IN_USE }, data: input })
      : { count: 0 };

    return count > 0
      ? transaction.menuPackage.findUniqueOrThrow({ where: { id }, select: PACKAGE_VIEW })
      : null;
  }

  /** The name it had, or null when there was no such package in use. */
  async archivePackage(transaction: TenantTransaction, id: string, at: Date) {
    const row = isUuid(id)
      ? await transaction.menuPackage.findFirst({
          where: { id, ...IN_USE },
          select: { name: true },
        })
      : null;

    if (row) {
      await transaction.menuPackage.updateMany({ where: { id }, data: { archivedAt: at } });
    }

    return row?.name ?? null;
  }

  createAddOn(transaction: TenantTransaction, input: VenueAddOnInput) {
    return transaction.venueAddOn.create({
      data: { ...input, organizationId: this.tenant.organizationId },
      select: ADD_ON_VIEW,
    });
  }

  async updateAddOn(transaction: TenantTransaction, id: string, input: VenueAddOnInput) {
    // Only a uuid can name a row, so anything else is simply not found.
    const { count } = isUuid(id)
      ? await transaction.venueAddOn.updateMany({ where: { id, ...IN_USE }, data: input })
      : { count: 0 };

    return count > 0
      ? transaction.venueAddOn.findUniqueOrThrow({ where: { id }, select: ADD_ON_VIEW })
      : null;
  }

  async archiveAddOn(transaction: TenantTransaction, id: string, at: Date) {
    const row = isUuid(id)
      ? await transaction.venueAddOn.findFirst({ where: { id, ...IN_USE }, select: { name: true } })
      : null;

    if (row) {
      await transaction.venueAddOn.updateMany({ where: { id }, data: { archivedAt: at } });
    }

    return row?.name ?? null;
  }

  createPeakPrice(transaction: TenantTransaction, input: PeakPriceInput) {
    return transaction.peakPrice.create({
      data: { ...input, organizationId: this.tenant.organizationId },
      select: PEAK_PRICE_VIEW,
    });
  }

  async updatePeakPrice(transaction: TenantTransaction, id: string, input: PeakPriceInput) {
    const { count } = isUuid(id)
      ? await transaction.peakPrice.updateMany({ where: { id }, data: input })
      : { count: 0 };

    return count > 0
      ? transaction.peakPrice.findUniqueOrThrow({ where: { id }, select: PEAK_PRICE_VIEW })
      : null;
  }

  async deletePeakPrice(transaction: TenantTransaction, id: string) {
    const row = isUuid(id)
      ? await transaction.peakPrice.findFirst({ where: { id }, select: { name: true } })
      : null;

    if (row) {
      await transaction.peakPrice.deleteMany({ where: { id } });
    }

    return row?.name ?? null;
  }

  /**
   * One row a venue. Under the venue's terms lock, so two first saves can't both insert: the
   * tenant client has no upsert, on purpose, because an upsert's create half isn't scoped.
   */
  async setTerms(transaction: TenantTransaction, input: BookingTermsInput): Promise<BookingTerms> {
    const { organizationId } = this.tenant;
    const key = `venue:terms:${organizationId}`;

    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;

    const exists = (await transaction.bookingTerms.count()) > 0;
    const row = exists
      ? await transaction.bookingTerms.update({
          where: { organizationId },
          data: input,
          select: TERMS_VIEW,
        })
      : await transaction.bookingTerms.create({
          data: { ...input, organizationId },
          select: TERMS_VIEW,
        });

    return bookingTermsSchema.parse(row);
  }
}
