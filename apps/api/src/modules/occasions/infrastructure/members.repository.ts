import type { OccasionPermission } from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { OccasionContext } from '#core/occasion-scope/occasion-context.js';
import {
  OccasionPrismaService,
  type OccasionTransaction,
} from '#core/occasion-scope/occasion-prisma.service.js';

export type MemberRow = Prisma.OccasionMemberGetPayload<object>;

export type NewMemberRow = {
  name: string;
  phone: string;
  permissions: readonly OccasionPermission[];
};

/** What the host may change about a co-host: what they're called, and what they may do. */
export type MemberChangeArgs = { name?: string; permissions?: readonly OccasionPermission[] };

const live = { removedAt: null };

/**
 * A function's members (K1.2), through the occasion client. Removed, not deleted, so the family
 * keeps its history; one live row a number, which a partial unique index holds.
 */
@Injectable()
export class MembersRepository {
  constructor(
    private readonly occasions: OccasionPrismaService,
    private readonly context: OccasionContext,
  ) {}

  /** The host first, then co-hosts in the order they were added. */
  list(): Promise<MemberRow[]> {
    return this.occasions.client.occasionMember.findMany({
      where: live,
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
    });
  }

  find(id: string): Promise<MemberRow | null> {
    return this.occasions.client.occasionMember.findFirst({ where: { id, ...live } });
  }

  /**
   * One function's changes at a time, so two adds can't both pass the limit of ten. An advisory
   * lock keyed by the function, held to the end of the transaction.
   */
  inLock<Result>(
    hostPhone: string,
    work: (transaction: OccasionTransaction) => Promise<Result>,
  ): Promise<Result> {
    return this.occasions.client.$transaction(async (transaction) => {
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`occasion-host:${hostPhone}`}, 0))`;
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`occasion-members:${this.context.occasionId}`}, 0))`;

      return work(transaction);
    });
  }

  liveIn(transaction: OccasionTransaction): Promise<MemberRow[]> {
    return transaction.occasionMember.findMany({ where: live });
  }

  add(transaction: OccasionTransaction, member: NewMemberRow): Promise<MemberRow> {
    return transaction.occasionMember.create({
      data: {
        occasionId: this.context.occasionId,
        role: 'COHOST',
        name: member.name,
        phone: member.phone,
        permissions: [...member.permissions],
      },
    });
  }

  change(id: string, change: MemberChangeArgs): Promise<MemberRow> {
    return this.occasions.client.occasionMember.update({
      where: { id },
      data: {
        ...(change.name === undefined ? {} : { name: change.name }),
        ...(change.permissions === undefined ? {} : { permissions: [...change.permissions] }),
      },
    });
  }

  async remove(id: string, now: Date): Promise<void> {
    await this.occasions.client.occasionMember.updateMany({
      where: { id, ...live },
      data: { removedAt: now },
    });
  }

  /**
   * Co-hosts added since `since` to any function the number hosts: read across functions in SQL,
   * inside the transaction that holds the host's lock, since the cap is the host's (1109).
   */
  async addedByHostSince(
    transaction: OccasionTransaction,
    phone: string,
    since: Date,
  ): Promise<number> {
    const [row] = await transaction.$queryRaw<{ added: bigint }[]>`
      SELECT count(*) AS added
      FROM "occasion_member" cohost
      WHERE cohost."role" = 'COHOST' AND cohost."created_at" >= ${since}
        AND EXISTS (
          SELECT 1 FROM "occasion_member" host
          WHERE host."occasion_id" = cohost."occasion_id" AND host."role" = 'HOST'
            AND host."phone" = ${phone} AND host."removed_at" IS NULL
        )`;

    return Number(row?.added ?? 0);
  }
}
