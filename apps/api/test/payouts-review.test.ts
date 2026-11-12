import { randomUUID } from 'node:crypto';

import { platformPayoutListSchema, platformPayoutSchema, problemSchema } from '@mela/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ACCOUNT_NUMBER, PayoutWorld, PROCEEDS_MINOR } from './support/payouts.js';

/**
 * Decision 466, staff's side: approving what an owner asked for, sending it in the bank's bulk
 * transfer file, and saying whether the bank paid it. A payout that won't be paid gives its money
 * back. The owner's side is `rupee-payouts.test.ts`.
 */
let w: PayoutWorld;

beforeAll(async () => {
  w = await PayoutWorld.start();
});

afterAll(async () => {
  await w.app.close();
});

describe('a payout that is paid', () => {
  it('approves, sends in the bank file, and records the bank’s reference', async () => {
    // Mela's fee on the door sale comes off the balance, and is settled when the payout that
    // netted it is paid.
    const who = await w.organiser({ atTheDoor: true });
    const payout = await w.ask(who);

    const queue = platformPayoutListSchema.parse(
      (await w.as(w.support, 'get', '/platform/payouts?status=REQUESTED&pageSize=100').expect(200))
        .body,
    );

    expect(queue.items.map(({ id }) => id)).toContain(payout.id);
    await w.byStaff(payout.id, 'approve', {}, w.support).expect(403);

    expect(
      platformPayoutSchema.parse((await w.byStaff(payout.id, 'approve').expect(200)).body),
    ).toMatchObject({
      status: 'APPROVED',
      organization: { id: who.organizationId },
      accountName: 'Pemba Lama',
    });

    const file = await w.bankFile([payout.id]).expect(200);
    const [header, line] = file.text.split('\r\n');

    expect(file.headers['content-type']).toMatch(/text\/csv/);
    expect(header).toBe(
      'Payout,Organiser,Account holder,Bank,Branch,Account number,Amount,Currency,Narration',
    );
    expect(line).toContain(ACCOUNT_NUMBER);
    expect(line).toContain(`${String(payout.amount.amountMinor / 100)}.00`);

    // Sent once: the same file can't be made twice.
    await w.bankFile([payout.id]).expect(409);

    const paid = platformPayoutSchema.parse(
      (await w.byStaff(payout.id, 'paid', { reference: 'NABIL-2026-118842' }).expect(200)).body,
    );

    expect(paid).toMatchObject({ status: 'PAID', bankReference: 'NABIL-2026-118842' });
    expect(
      (await w.prisma.order.findUniqueOrThrow({ where: { id: who.doorOrderId ?? '' } }))
        .feeSettledAt,
    ).not.toBeNull();
    expect(
      (
        await w.prisma.platformAuditEntry.findMany({
          where: { targetId: who.organizationId, action: { startsWith: 'PAYOUT' } },
          orderBy: { createdAt: 'asc' },
        })
      ).map(({ action }) => action),
    ).toEqual(['PAYOUT_APPROVED', 'PAYOUT_PAID']);
  });
});

describe('a payout that is not', () => {
  it('puts the money back when the bank refuses the transfer', async () => {
    const who = await w.organiser({ orders: 1 });
    const payout = await w.ask(who);

    await w.byStaff(payout.id, 'approve').expect(200);
    await w.bankFile([payout.id]).expect(200);
    await w.byStaff(payout.id, 'failed', { reason: 'Closed' }).expect(422);

    const failed = platformPayoutSchema.parse(
      (
        await w
          .byStaff(payout.id, 'failed', {
            reason: 'The bank says the account is closed',
          })
          .expect(200)
      ).body,
    );

    expect(failed).toMatchObject({
      status: 'FAILED',
      failureReason: 'The bank says the account is closed',
    });
    expect(await w.available(who)).toBe(PROCEEDS_MINOR);
    await w.byStaff(payout.id, 'paid', { reference: 'NABIL-2026-1' }).expect(409);
  });

  it('holds an approval while a changed bank account waits, then pays the one staff checked', async () => {
    const who = await w.organiser({ orders: 1 });
    const payout = await w.ask(who);
    const changed = '20207654321098';
    const where = { organizationId: who.organizationId };

    // The owner changes the account after asking: the check goes back to staff.
    await w.prisma.organizerVerification.update({
      where,
      data: {
        status: 'SUBMITTED',
        bankName: 'Global IME Bank',
        accountNumberSealed: w.seal(changed, who.organizationId),
        accountNumberLast4: changed.slice(-4),
      },
    });

    expect(problemSchema.parse((await w.byStaff(payout.id, 'approve').expect(409)).body).code).toBe(
      'PAYOUT_NOT_ALLOWED',
    );

    await w.prisma.organizerVerification.update({ where, data: { status: 'APPROVED' } });

    expect(
      platformPayoutSchema.parse((await w.byStaff(payout.id, 'approve').expect(200)).body),
    ).toMatchObject({ bankName: 'Global IME Bank', accountNumberLast4: '1098' });

    const file = await w.bankFile([payout.id]).expect(200);

    expect(file.text).toContain(changed);
    expect(file.text).not.toContain(ACCOUNT_NUMBER);
  });

  it('cancels an approved payout that should not go, and gives the money back', async () => {
    const who = await w.organiser({ orders: 1 });
    const payout = await w.ask(who);

    await w.byStaff(payout.id, 'approve').expect(200);
    await w
      .byStaff(payout.id, 'cancel', { reason: 'The organiser asked us to wait a week' })
      .expect(200);

    expect(await w.available(who)).toBe(PROCEEDS_MINOR);
    await w.bankFile([payout.id]).expect(409);
  });

  it('can’t mark one paid that was never sent, nor find one that does not exist', async () => {
    const who = await w.organiser({ orders: 1 });
    const payout = await w.ask(who);
    const other = await w.organiser({ orders: 1 });
    const approved = await w.ask(other);

    await w.byStaff(approved.id, 'approve').expect(200);
    // A file holds every payout named or none: one not approved refuses it.
    await w.bankFile([approved.id, payout.id]).expect(409);
    await w.bankFile([approved.id]).expect(200);

    await w.byStaff(payout.id, 'paid', { reference: 'NABIL-2026-2' }).expect(409);
    await w.byStaff(randomUUID(), 'approve').expect(404);
    await w.byStaff('not-a-payout', 'approve').expect(404);
  });
});
