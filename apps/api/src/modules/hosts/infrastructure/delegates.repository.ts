import type { DelegatePermission, DelegateView } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import {
  TenantPrismaService,
  type TenantTransaction,
} from '#core/tenancy/tenant-prisma.service.js';

import type { LiveDelegate } from '../domain/family-access.js';

const LIVE = { removedAt: null } as const;

const VIEW = {
  id: true,
  name: true,
  phone: true,
  permissions: true,
  createdAt: true,
} as const;

type Row = {
  id: string;
  name: string;
  phone: string;
  permissions: DelegatePermission[];
  createdAt: Date;
};

const toView = ({ createdAt, ...row }: Row): DelegateView => ({
  ...row,
  addedAt: createdAt.toISOString(),
});

/** A delegate as the host adds them, their mobile read as E.164. */
export type NewDelegateRow = {
  name: string;
  phone: string;
  permissions: readonly DelegatePermission[];
};

/** Where a number is trusted, found across venues as the family's own number is. */
export type DelegatedBooking = { bookingId: string; organizationId: string };

/**
 * The people a host trusts with a booking (P2a, decision 924), owned by `hosts`. Read and written
 * in the venue's context by the tenant client, except finding a number's bookings, which reads
 * across venues by the partial index of live numbers.
 */
@Injectable()
export class DelegatesRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly root: PrismaService,
    private readonly tenant: TenantContext,
  ) {}

  /** Across venues: the bookings a number is a live delegate on. */
  delegatedTo(phone: string): Promise<DelegatedBooking[]> {
    return this.root.bookingDelegate.findMany({
      where: { phone, ...LIVE },
      select: { bookingId: true, organizationId: true },
      orderBy: { bookingId: 'asc' },
    });
  }

  /** The booking's live delegates, oldest first, as access is decided and the host reads them. */
  async live(bookingId: string, transaction?: TenantTransaction): Promise<DelegateView[]> {
    const client = transaction ?? this.prisma.client;
    const rows = await client.bookingDelegate.findMany({
      where: { bookingId, ...LIVE },
      select: VIEW,
      orderBy: { createdAt: 'asc' },
    });

    return rows.map(toView);
  }

  /**
   * One booking's changes at a time, so two adds can't both pass the limit of ten. An advisory
   * lock of the module's own, keyed by the booking, rather than a lock on `booking`, whose rows
   * are `bookings`' to lock.
   */
  async lock(transaction: TenantTransaction, bookingId: string): Promise<void> {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`booking-delegates:${bookingId}`}, 0))`;
  }

  async add(
    transaction: TenantTransaction,
    bookingId: string,
    delegate: NewDelegateRow,
  ): Promise<DelegateView> {
    const row = await transaction.bookingDelegate.create({
      data: {
        organizationId: this.tenant.organizationId,
        bookingId,
        ...delegate,
        permissions: [...delegate.permissions],
      },
      select: VIEW,
    });

    return toView(row);
  }

  /** Null for a delegate that isn't this booking's, or was removed. */
  async change(
    transaction: TenantTransaction,
    bookingId: string,
    id: string,
    permissions: readonly DelegatePermission[],
  ): Promise<DelegateView | null> {
    const { count } = await transaction.bookingDelegate.updateMany({
      where: { id, bookingId, ...LIVE },
      data: { permissions: [...permissions] },
    });

    if (count === 0) {
      return null;
    }

    const row = await transaction.bookingDelegate.findFirst({ where: { id }, select: VIEW });

    return row && toView(row);
  }

  /** Removed, not deleted: the row stays as the family's history. False if there was none. */
  async remove(
    transaction: TenantTransaction,
    bookingId: string,
    id: string,
    now: Date,
  ): Promise<boolean> {
    const { count } = await transaction.bookingDelegate.updateMany({
      where: { id, bookingId, ...LIVE },
      data: { removedAt: now },
    });

    return count > 0;
  }
}

/** Live delegates as `accessOf` reads them. */
export const asLive = (delegates: readonly DelegateView[]): LiveDelegate[] =>
  delegates.map(({ id, name, phone, permissions }) => ({ id, name, phone, permissions }));
