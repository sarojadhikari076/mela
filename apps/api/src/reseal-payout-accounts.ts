/**
 * Moves every sealed bank account number onto the newest key in `PAYOUT_SEAL_KEYS` (decision 809),
 * and the families' sagun ledgers with them, which the same ring seals under keys of their own
 * (decision 954).
 *
 *   pnpm payouts:reseal
 *   node dist/reseal-payout-accounts.js    (inside the API image)
 *
 * Run it after putting a new key first in `PAYOUT_SEAL_KEYS` and deploying, and before removing an
 * old key or rotating `BETTER_AUTH_SECRET`. `runbooks/leaked-secret.md` has the order.
 */
import { createDatabaseAdapter, PrismaClient } from '@mela/db';
import { z } from 'zod';

import { giftSealRing, resealGifts } from './modules/gifts/index.js';
import { resealAccounts } from './modules/payouts/application/reseal-accounts.js';
import { accountSealRing } from './modules/payouts/domain/account-seal-ring.js';

const env = z
  .object({
    DATABASE_URL: z.url(),
    BETTER_AUTH_SECRET: z.string().min(32),
    PAYOUT_SEAL_KEYS: z.string().min(1, 'Set PAYOUT_SEAL_KEYS first: there is no key to move to.'),
  })
  .parse(process.env);
const ring = accountSealRing(env.BETTER_AUTH_SECRET, env.PAYOUT_SEAL_KEYS);
const prisma = new PrismaClient({ adapter: createDatabaseAdapter(env.DATABASE_URL) });

try {
  const { resealed, alreadyCurrent } = await resealAccounts(prisma, ring);

  console.log(
    `Re-sealed ${String(resealed)} account numbers; ${String(alreadyCurrent)} were already current.`,
  );

  const gifts = await resealGifts(
    prisma,
    giftSealRing(env.BETTER_AUTH_SECRET, env.PAYOUT_SEAL_KEYS),
  );

  console.log(
    `Re-sealed ${String(gifts.resealed)} gifts; ${String(gifts.alreadyCurrent)} were already current.`,
  );
} finally {
  await prisma.$disconnect();
}
