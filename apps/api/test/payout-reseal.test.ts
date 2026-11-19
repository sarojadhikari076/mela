import { randomBytes } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { resealAccounts } from '../src/modules/payouts/application/reseal-accounts.js';
import { accountSealRing } from '../src/modules/payouts/domain/account-seal-ring.js';
import { open } from '../src/modules/payouts/domain/sealed-text.js';

import { ACCOUNT_NUMBER, PayoutWorld } from './support/payouts.js';

/**
 * Decision 809: account numbers sealed under the key derived from `BETTER_AUTH_SECRET` move onto a
 * key of their own, after which rotating the secret loses nothing. Scoped to one organisation, so
 * the other files' rows, sealed as this app seals, stay readable to their own apps.
 */
let w: PayoutWorld;

beforeAll(async () => {
  w = await PayoutWorld.start();
});

afterAll(async () => {
  await w.app.close();
});

describe('re-sealing account numbers under a key of their own', () => {
  it('moves the check and its payout onto the newest key, readable without the old secret', async () => {
    const who = await w.organiser();
    const payout = await w.ask(who);
    const scope = { organizationId: who.organizationId };
    const keys = `k1:${randomBytes(32).toString('base64')}`;
    const ring = accountSealRing(process.env.BETTER_AUTH_SECRET ?? '', keys);

    expect(await resealAccounts(w.prisma, ring, scope)).toEqual({ resealed: 2, alreadyCurrent: 0 });

    const check = await w.prisma.organizerVerification.findFirstOrThrow({ where: scope });
    const asked = await w.prisma.payout.findUniqueOrThrow({ where: { id: payout.id } });
    const secretRotated = accountSealRing(randomBytes(32).toString('hex'), keys);

    for (const sealed of [check.accountNumberSealed ?? '', asked.accountNumberSealed]) {
      expect(sealed.startsWith('v2.k1.')).toBe(true);
      expect(open(secretRotated, sealed, who.organizationId)).toBe(ACCOUNT_NUMBER);
    }

    // A second run finds nothing to move, and a newer key moves both again.
    expect(await resealAccounts(w.prisma, ring, scope)).toEqual({ resealed: 0, alreadyCurrent: 2 });

    const rotated = accountSealRing('', `k2:${randomBytes(32).toString('base64')},${keys}`);

    expect(await resealAccounts(w.prisma, rotated, scope)).toEqual({
      resealed: 2,
      alreadyCurrent: 0,
    });
  });
});
