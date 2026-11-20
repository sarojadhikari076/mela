import type { PrismaClient } from '@mela/db';

import { isCurrent, open, seal, type SealKeyRing } from '#core/sealing/sealed-text.js';

const PAGE = 500;

/** A row holding a sealed number: its key, the organisation the seal is bound to, and the value. */
type SealedRow = { key: string; organizationId: string; sealed: string };

/** One table of sealed numbers: a page of rows after a key, and a swap that loses to a newer write. */
type SealedTable = {
  page: (after: string | undefined) => Promise<SealedRow[]>;
  swap: (key: string, from: string, to: string) => Promise<number>;
};

export type ResealResult = { resealed: number; alreadyCurrent: number };

export type ResealScope = { organizationId?: string };

/** Organiser checks, one per organisation and keyed by it; a check with no account yet is skipped. */
function checks(prisma: PrismaClient, { organizationId }: ResealScope): SealedTable {
  return {
    page: async (after) => {
      const rows = await prisma.organizerVerification.findMany({
        select: { organizationId: true, accountNumberSealed: true },
        where: {
          accountNumberSealed: { not: null },
          ...(organizationId ? { organizationId } : {}),
        },
        orderBy: { organizationId: 'asc' },
        take: PAGE,
        ...(after ? { cursor: { organizationId: after }, skip: 1 } : {}),
      });

      return rows.map((row) => ({
        key: row.organizationId,
        organizationId: row.organizationId,
        sealed: row.accountNumberSealed ?? '',
      }));
    },
    swap: async (key, from, to) =>
      (
        await prisma.organizerVerification.updateMany({
          where: { organizationId: key, accountNumberSealed: from },
          data: { accountNumberSealed: to },
        })
      ).count,
  };
}

/** Payouts, which copied the number when they were asked for. */
function payouts(prisma: PrismaClient, { organizationId }: ResealScope): SealedTable {
  return {
    page: async (after) => {
      const rows = await prisma.payout.findMany({
        select: { id: true, organizationId: true, accountNumberSealed: true },
        where: organizationId ? { organizationId } : {},
        orderBy: { id: 'asc' },
        take: PAGE,
        ...(after ? { cursor: { id: after }, skip: 1 } : {}),
      });

      return rows.map((row) => ({
        key: row.id,
        organizationId: row.organizationId,
        sealed: row.accountNumberSealed,
      }));
    },
    swap: async (key, from, to) =>
      (
        await prisma.payout.updateMany({
          where: { id: key, accountNumberSealed: from },
          data: { accountNumberSealed: to },
        })
      ).count,
  };
}

/**
 * Moves every sealed account number onto the ring's newest key (decision 809): organiser checks,
 * and the payouts that copied a number. Run it after putting a new key first, and before the old
 * key, or `BETTER_AUTH_SECRET` for `v1.` values, goes. Safe to repeat: a row someone changed in
 * the meantime is left for the next run rather than overwritten.
 */
export async function resealAccounts(
  prisma: PrismaClient,
  ring: SealKeyRing,
  scope: ResealScope = {},
): Promise<ResealResult> {
  const result: ResealResult = { resealed: 0, alreadyCurrent: 0 };

  for (const table of [checks(prisma, scope), payouts(prisma, scope)]) {
    let after: string | undefined;

    for (let rows = await table.page(after); rows.length > 0; rows = await table.page(after)) {
      for (const { key, organizationId, sealed } of rows) {
        if (isCurrent(ring, sealed)) {
          result.alreadyCurrent += 1;
        } else {
          const next = seal(ring, open(ring, sealed, organizationId), organizationId);

          result.resealed += await table.swap(key, sealed, next);
        }
      }

      after = rows.at(-1)?.key;
    }
  }

  return result;
}
