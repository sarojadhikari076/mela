import { isUuid } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import {
  TenantPrismaService,
  type TenantTransaction,
} from '#core/tenancy/tenant-prisma.service.js';

import { writeBuyerPush } from '../../notifications/index.js';

const LIVE = { removedAt: null } as const;

const ROW = {
  id: true,
  name: true,
  invited: true,
  phone: true,
  rsvpCount: true,
  rsvpAt: true,
  textedAt: true,
  passOrderId: true,
} as const;

export type HouseholdRow = {
  id: string;
  name: string;
  invited: number;
  phone: string | null;
  rsvpCount: number | null;
  rsvpAt: Date | null;
  textedAt: Date | null;
  passOrderId: string | null;
};

export type HouseholdFields = { name: string; invited: number; phone: string | null };

/** Where a household is, found across venues from its link (P2b, decision 927). */
export type HouseholdAt = { bookingId: string; organizationId: string };

/**
 * A booking's households and their answers (P2b, decisions 926 to 929), owned by `hosts`. Read and
 * written in the venue's context by the tenant client, except finding the venue a link names.
 */
@Injectable()
export class HouseholdsRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly root: PrismaService,
    private readonly tenant: TenantContext,
  ) {}

  /** Across venues: the booking a household's link belongs to, or null for none or a removed one. */
  async locate(id: string): Promise<HouseholdAt | null> {
    if (!isUuid(id)) {
      return null;
    }

    return this.root.household.findFirst({
      where: { id, ...LIVE },
      select: { bookingId: true, organizationId: true },
    });
  }

  /** A booking's live households, in the order the family added them. */
  live(bookingId: string, transaction?: TenantTransaction): Promise<HouseholdRow[]> {
    return (transaction ?? this.prisma.client).household.findMany({
      where: { bookingId, ...LIVE },
      select: ROW,
      orderBy: { createdAt: 'asc' },
    });
  }

  /** Every pass a booking's households were given, removed households' included (P2c). */
  async passOrders(bookingId: string): Promise<string[]> {
    const rows = await this.prisma.client.household.findMany({
      where: { bookingId, passOrderId: { not: null } },
      select: { passOrderId: true },
    });

    return rows.flatMap(({ passOrderId }) => (passOrderId ? [passOrderId] : []));
  }

  async one(bookingId: string, id: string, transaction?: TenantTransaction) {
    if (!isUuid(id)) {
      return null;
    }

    return (transaction ?? this.prisma.client).household.findFirst({
      where: { id, bookingId, ...LIVE },
      select: ROW,
    });
  }

  /** One booking's changes at a time, so two adds can't pass the limit together. */
  async lock(transaction: TenantTransaction, bookingId: string): Promise<void> {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`booking-households:${bookingId}`}, 0))`;
  }

  countLive(transaction: TenantTransaction, bookingId: string): Promise<number> {
    return transaction.household.count({ where: { bookingId, ...LIVE } });
  }

  add(transaction: TenantTransaction, bookingId: string, fields: HouseholdFields) {
    return transaction.household.create({
      data: { organizationId: this.tenant.organizationId, bookingId, ...fields },
      select: ROW,
    });
  }

  async change(transaction: TenantTransaction, id: string, fields: HouseholdFields) {
    await transaction.household.updateMany({ where: { id, ...LIVE }, data: fields });

    return transaction.household.findFirstOrThrow({ where: { id }, select: ROW });
  }

  /** Removed, not deleted. False if it was already. */
  async remove(transaction: TenantTransaction, bookingId: string, id: string, now: Date) {
    const { count } = await transaction.household.updateMany({
      where: { id, bookingId, ...LIVE },
      data: { removedAt: now },
    });

    return count > 0;
  }

  /** The answer, held to those invited by the table's own CHECK. */
  /** The household's answer, and its host's push in Mela in the same transaction (1050). */
  async answer(id: string, bookingId: string, count: number, now: Date) {
    await this.prisma.client.$transaction(async (transaction) => {
      const { count: changed } = await transaction.household.updateMany({
        where: { id, ...LIVE },
        data: { rsvpCount: count, rsvpAt: now },
      });

      if (changed > 0) {
        await writeBuyerPush(transaction, {
          kind: 'HOUSEHOLD_ANSWERED',
          bookingId,
          householdId: id,
        });
      }
    });
  }

  async markTexted(id: string, now: Date): Promise<void> {
    await this.prisma.client.household.updateMany({
      where: { id, ...LIVE, textedAt: null },
      data: { textedAt: now },
    });
  }

  /** The household's pass, once: a second issue for it finds the first already there. */
  async setPassOrder(id: string, orderId: string): Promise<boolean> {
    const { count } = await this.prisma.client.household.updateMany({
      where: { id, passOrderId: null },
      data: { passOrderId: orderId },
    });

    return count > 0;
  }
}
