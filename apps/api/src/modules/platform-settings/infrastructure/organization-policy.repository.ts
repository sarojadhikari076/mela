import type { TrustLevel } from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

export type PolicyRow = {
  trustLevel: TrustLevel;
  limitOverrides: Prisma.JsonValue;
  featureOverrides: Prisma.JsonValue;
  payoutHoldDays: number | null;
  advanceLimits: Prisma.JsonValue;
  updatedAt: Date;
};

export type OverrideRow = {
  id: string;
  currency: string;
  percentBp: number;
  fixedMinor: number;
  capMinor: number;
  validFrom: Date;
  validTo: Date | null;
  reason: string;
  createdByName: string;
  createdAt: Date;
};

export type PolicyChange = {
  trustLevel?: TrustLevel;
  limitOverrides?: Prisma.InputJsonValue;
  featureOverrides?: Prisma.InputJsonValue;
  payoutHoldDays?: number | null;
  advanceLimits?: Prisma.InputJsonValue;
};

export type NewOverride = Omit<OverrideRow, 'id' | 'createdAt'> & {
  organizationId: string;
  createdById: string;
};

const POLICY = {
  trustLevel: true,
  limitOverrides: true,
  featureOverrides: true,
  payoutHoldDays: true,
  advanceLimits: true,
  updatedAt: true,
} as const;

const OVERRIDE = {
  id: true,
  currency: true,
  percentBp: true,
  fixedMinor: true,
  capMinor: true,
  validFrom: true,
  validTo: true,
  reason: true,
  createdByName: true,
  createdAt: true,
} as const;

/** Each organisation's terms and fee overrides. Writes take the caller's transaction. */
@Injectable()
export class OrganizationPolicyRepository {
  constructor(private readonly prisma: PrismaService) {}

  find(organizationId: string): Promise<PolicyRow | null> {
    return this.prisma.organizationPolicy.findUnique({
      where: { organizationId },
      select: POLICY,
    });
  }

  /** Overrides that apply now or will: the resolver never needs one that has ended. */
  liveOverrides(organizationId: string, now: Date): Promise<OverrideRow[]> {
    return this.prisma.organizationFeeOverride.findMany({
      where: { organizationId, OR: [{ validTo: null }, { validTo: { gt: now } }] },
      select: OVERRIDE,
      orderBy: { validFrom: 'asc' },
    });
  }

  /** Every override, newest first, for the console. */
  allOverrides(organizationId: string): Promise<OverrideRow[]> {
    return this.prisma.organizationFeeOverride.findMany({
      where: { organizationId },
      select: OVERRIDE,
      orderBy: { validFrom: 'desc' },
    });
  }

  /** The row as it was, locked, so a change and its log entry describe the same before. */
  async findForUpdate(
    transaction: Prisma.TransactionClient,
    organizationId: string,
  ): Promise<PolicyRow | null> {
    const locked = await transaction.$queryRaw<{ organization_id: string }[]>`
      SELECT "organization_id" FROM "organization_policy"
      WHERE "organization_id" = ${organizationId}::uuid FOR UPDATE`;

    return locked.length === 0
      ? null
      : transaction.organizationPolicy.findUnique({ where: { organizationId }, select: POLICY });
  }

  async save(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    change: PolicyChange,
    now: Date,
  ): Promise<void> {
    await transaction.organizationPolicy.upsert({
      where: { organizationId },
      create: { organizationId, ...change, updatedAt: now },
      update: { ...change, updatedAt: now },
    });
  }

  async addOverride(transaction: Prisma.TransactionClient, data: NewOverride): Promise<string> {
    const { id } = await transaction.organizationFeeOverride.create({
      data,
      select: { id: true },
    });

    return id;
  }

  findOverride(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    id: string,
  ): Promise<OverrideRow | null> {
    return transaction.organizationFeeOverride.findFirst({
      where: { id, organizationId },
      select: OVERRIDE,
    });
  }

  /** Ends one in force. No order was charged after `validTo`, so the row stays to explain those before. */
  async endOverride(
    transaction: Prisma.TransactionClient,
    id: string,
    validTo: Date,
  ): Promise<void> {
    await transaction.organizationFeeOverride.update({ where: { id }, data: { validTo } });
  }

  /** Withdraws one that hasn't begun, which nothing was ever charged on. */
  async removeOverride(transaction: Prisma.TransactionClient, id: string): Promise<void> {
    await transaction.organizationFeeOverride.delete({ where: { id } });
  }
}
