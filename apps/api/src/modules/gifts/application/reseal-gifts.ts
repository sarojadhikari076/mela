import type { PrismaClient } from '@mela/db';

import { isCurrent, open, seal, type SealKeyRing } from '#core/sealing/sealed-text.js';

import { giftContext, givenContext } from '../domain/gift-seal-ring.js';

const PAGE = 500;

/** A sealed row: its id, what its seal is bound to, and the value. */
type SealedRow = { id: string; context: string; sealed: string };

type SealedTable = {
  page: (after: string | undefined) => Promise<SealedRow[]>;
  swap: (id: string, from: string, to: string) => Promise<number>;
};

export type GiftResealResult = { resealed: number; alreadyCurrent: number };

/** For a test: one function's gifts and one number's given gifts, so other rows stay put. */
export type GiftResealScope = { bookingId?: string; ownerPhone?: string };

function received(prisma: PrismaClient, { bookingId }: GiftResealScope): SealedTable {
  return {
    page: async (after) => {
      const rows = await prisma.gift.findMany({
        select: { id: true, bookingId: true, clientKey: true, sealed: true },
        where: bookingId ? { bookingId } : {},
        orderBy: { id: 'asc' },
        take: PAGE,
        ...(after ? { cursor: { id: after }, skip: 1 } : {}),
      });

      return rows.map(({ id, bookingId, clientKey, sealed }) => ({
        id,
        context: giftContext(bookingId, clientKey),
        sealed,
      }));
    },
    swap: async (id, from, to) =>
      (await prisma.gift.updateMany({ where: { id, sealed: from }, data: { sealed: to } })).count,
  };
}

function given(prisma: PrismaClient, { ownerPhone }: GiftResealScope): SealedTable {
  return {
    page: async (after) => {
      const rows = await prisma.givenGift.findMany({
        select: { id: true, ownerPhone: true, sealed: true },
        where: ownerPhone ? { ownerPhone } : {},
        orderBy: { id: 'asc' },
        take: PAGE,
        ...(after ? { cursor: { id: after }, skip: 1 } : {}),
      });

      return rows.map((row) => ({
        id: row.id,
        context: givenContext(row.ownerPhone),
        sealed: row.sealed,
      }));
    },
    swap: async (id, from, to) =>
      (await prisma.givenGift.updateMany({ where: { id, sealed: from }, data: { sealed: to } }))
        .count,
  };
}

/**
 * Moves the sagun ledger onto the ring's newest key (decision 954), as `resealAccounts` moves bank
 * account numbers, and in the same run of `pnpm payouts:reseal`. Safe to repeat: a row changed in
 * the meantime is left for the next run rather than overwritten.
 */
export async function resealGifts(
  prisma: PrismaClient,
  ring: SealKeyRing,
  scope: GiftResealScope = {},
): Promise<GiftResealResult> {
  const result: GiftResealResult = { resealed: 0, alreadyCurrent: 0 };

  for (const table of [received(prisma, scope), given(prisma, scope)]) {
    let after: string | undefined;

    for (let rows = await table.page(after); rows.length > 0; rows = await table.page(after)) {
      for (const { id, context, sealed } of rows) {
        if (isCurrent(ring, sealed)) {
          result.alreadyCurrent += 1;
        } else {
          result.resealed += await table.swap(
            id,
            sealed,
            seal(ring, open(ring, sealed, context), context),
          );
        }
      }

      after = rows.at(-1)?.id;
    }
  }

  return result;
}
