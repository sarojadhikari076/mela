import type { BlessingStatus } from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';

/** A page as the abroad module reads it. */
export type PageRow = {
  id: string;
  organizationId: string;
  bookingId: string;
  key: string;
  isOpen: boolean;
  streamUrl: string | null;
  sagunNote: string | null;
  sagunQrKey: string | null;
};

export type BlessingRow = {
  id: string;
  name: string;
  message: string;
  status: BlessingStatus;
  createdAt: Date;
};

const PAGE = {
  id: true,
  organizationId: true,
  bookingId: true,
  key: true,
  isOpen: true,
  streamUrl: true,
  sagunNote: true,
  sagunQrKey: true,
} as const;

const BLESSING = { id: true, name: true, message: true, status: true, createdAt: true } as const;

export type PageSettings = Pick<PageRow, 'isOpen' | 'streamUrl' | 'sagunNote'>;

export type NewBlessing = { name: string; message: string };

/**
 * The page from abroad and its blessings (P2e), owned by `abroad`. The host's reads and writes run
 * in the venue's context by the tenant client; a guest's arrive by the page's key alone, which is
 * found across venues by the root client, as a family's number is.
 */
@Injectable()
export class AbroadRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly root: PrismaService,
    private readonly tenant: TenantContext,
  ) {}

  /** Across venues: the page a link's key opens, or null. */
  byKey(key: string): Promise<PageRow | null> {
    return this.root.abroadPage.findUnique({ where: { key }, select: PAGE });
  }

  /** In the venue's context: the booking's page, or null before the host first saves it. */
  ofBooking(bookingId: string): Promise<PageRow | null> {
    return this.prisma.client.abroadPage.findFirst({ where: { bookingId }, select: PAGE });
  }

  /** The host's save: the first one makes the page, with its key; later ones change it. */
  async save(bookingId: string, settings: PageSettings, key: string): Promise<PageRow> {
    const existing = await this.ofBooking(bookingId);

    if (existing) {
      await this.prisma.client.abroadPage.updateMany({
        where: { id: existing.id },
        data: settings,
      });

      return { ...existing, ...settings };
    }

    return this.prisma.client.abroadPage.create({
      data: { organizationId: this.tenant.organizationId, bookingId, key, ...settings },
      select: PAGE,
    });
  }

  async setQr(pageId: string, sagunQrKey: string | null): Promise<void> {
    await this.prisma.client.abroadPage.updateMany({ where: { id: pageId }, data: { sagunQrKey } });
  }

  /** Every blessing on the page, for its host. */
  blessingsOf(pageId: string): Promise<BlessingRow[]> {
    return this.prisma.client.blessing.findMany({ where: { pageId }, select: BLESSING });
  }

  /** The newest shown blessings, for the page and the hall screen. */
  shown(pageId: string, take: number): Promise<BlessingRow[]> {
    return this.root.blessing.findMany({
      where: { pageId, status: 'SHOWN' },
      select: BLESSING,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
    });
  }

  count(pageId: string): Promise<number> {
    return this.root.blessing.count({ where: { pageId } });
  }

  /** The root client's transaction: a guest's blessing is written with no organiser in context. */
  inTransaction<Result>(work: (transaction: Prisma.TransactionClient) => Promise<Result>) {
    return this.root.$transaction(work);
  }

  /** Held to the end of the transaction, so a burst of guests can't pass a page's limit together. */
  async lockBlessings(transaction: Prisma.TransactionClient, pageId: string): Promise<void> {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`abroad-blessings:${pageId}`}, 0))`;
  }

  /** A page's blessings, or only those in one state, read inside the caller's transaction. */
  countBlessings(
    transaction: Prisma.TransactionClient,
    pageId: string,
    status?: BlessingStatus,
  ): Promise<number> {
    return transaction.blessing.count({ where: { pageId, ...(status && { status }) } });
  }

  async addBlessing(
    transaction: Prisma.TransactionClient,
    page: PageRow,
    blessing: NewBlessing,
  ): Promise<void> {
    await transaction.blessing.create({
      data: { organizationId: page.organizationId, pageId: page.id, ...blessing },
    });
  }

  /** The host's decision on one blessing; false when it isn't this page's. */
  async decide(
    pageId: string,
    id: string,
    status: Exclude<BlessingStatus, 'PENDING'>,
    now: Date,
  ): Promise<boolean> {
    const { count } = await this.prisma.client.blessing.updateMany({
      where: { id, pageId },
      data: { status, decidedAt: now },
    });

    return count > 0;
  }

  /** In the erasure's transaction: the pages of these bookings and their blessings (decision 965). */
  async erase(transaction: Prisma.TransactionClient, bookingIds: readonly string[]) {
    if (bookingIds.length === 0) {
      return [];
    }

    const pages = await transaction.abroadPage.findMany({
      where: { bookingId: { in: [...bookingIds] } },
      select: { sagunQrKey: true },
    });

    await transaction.abroadPage.deleteMany({ where: { bookingId: { in: [...bookingIds] } } });

    return pages.flatMap(({ sagunQrKey }) => (sagunQrKey ? [sagunQrKey] : []));
  }
}
