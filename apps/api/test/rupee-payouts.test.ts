import { randomUUID } from 'node:crypto';

import { bankPayoutListSchema, bankPayoutSchema, problemSchema } from '@mela/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ACCOUNT_NUMBER, PayoutWorld, PROCEEDS_MINOR } from './support/payouts.js';
import { rupeeSale } from './support/rupees.js';

/**
 * Decision 466, the owner's side: Mela pays an organiser what it collected for them, to the bank
 * account staff checked, once the hold is over. The money leaves the balance the moment it is
 * asked for, so two requests can't spend it twice, and comes back if the payout is taken back.
 * Staff's side is `payouts-review.test.ts`.
 */
let w: PayoutWorld;

beforeAll(async () => {
  w = await PayoutWorld.start();
});

afterAll(async () => {
  await w.app.close();
});

describe('asking for a payout', () => {
  it('pays out everything available when no amount is given, and takes it off at once', async () => {
    const who = await w.organiser();

    expect(await w.available(who)).toBe(2 * PROCEEDS_MINOR);

    const payout = await w.ask(who);

    expect(payout).toMatchObject({
      status: 'REQUESTED',
      amount: { amountMinor: 2 * PROCEEDS_MINOR, currency: 'NPR' },
      bankName: 'Nabil Bank',
      accountNumberLast4: '7890',
    });
    expect(await w.available(who)).toBe(0);
    expect(await w.ledgerKinds(payout.id)).toEqual([['PAYOUT', -BigInt(2 * PROCEEDS_MINOR)]]);
  });

  it('never shows the account number, sealed or open, to the organiser', async () => {
    const who = await w.organiser({ orders: 1 });

    await w.ask(who);

    const response = await w.payouts(who, who.finance, 'get').expect(200);

    expect(JSON.stringify(response.body)).not.toContain(ACCOUNT_NUMBER);
    expect(bankPayoutListSchema.parse(response.body).items).toHaveLength(1);
  });

  it('refuses more than is available, and says how much is', async () => {
    const who = await w.organiser({ orders: 1 });
    const response = await w
      .payouts(who)
      .send({ clientKey: randomUUID(), currency: 'NPR', amountMinor: PROCEEDS_MINOR + 1 })
      .expect(422);

    expect(problemSchema.parse(response.body)).toMatchObject({
      code: 'PAYOUT_TOO_LARGE',
      meta: { maximumMinor: PROCEEDS_MINOR },
    });
  });

  it("refuses money still held: the proceeds of an event that hasn't ended", async () => {
    const sale = await rupeeSale(w.app, { trustLevel: 'NEW' });

    await w.paidThroughEsewa(sale);
    await w.approveCheck(sale.organizationId);

    const response = await sale
      .asOwner('post', '/payouts')
      .send({ clientKey: randomUUID(), currency: 'NPR' })
      .expect(422);

    expect(problemSchema.parse(response.body).code).toBe('PAYOUT_TOO_LARGE');
  });

  it('leaves alone a refund staff have still to send by hand', async () => {
    const who = await w.organiser();
    const order = await w.prisma.order.findFirstOrThrow({ where: { eventId: who.event.id } });

    // eSewa can't send money back, so the refund waits for staff, and nothing has left the ledger.
    await who
      .asOwner('post', `/orders/${order.id}/refunds`)
      .send({
        clientKey: randomUUID(),
        reason: 'REQUESTED_BY_CUSTOMER',
        kind: 'AMOUNT',
        amountMinor: order.totalMinor,
      })
      .expect(201);

    expect(await w.available(who)).toBe(2 * PROCEEDS_MINOR - order.totalMinor);
    await w
      .payouts(who)
      .send({ clientKey: randomUUID(), currency: 'NPR', amountMinor: 2 * PROCEEDS_MINOR })
      .expect(422);
  });

  it("holds a cancelled event's money for its buyers, however long ago it would have ended", async () => {
    const who = await w.organiser();

    await w.prisma.event.update({ where: { id: who.event.id }, data: { status: 'CANCELLED' } });

    expect(await w.available(who)).toBe(0);
    await w.payouts(who).send({ clientKey: randomUUID(), currency: 'NPR' }).expect(422);
  });

  it("refuses an organiser whose check isn't approved", async () => {
    const who = await w.organiser({ checked: false });
    const response = await w
      .payouts(who)
      .send({ clientKey: randomUUID(), currency: 'NPR' })
      .expect(409);

    expect(problemSchema.parse(response.body).code).toBe('PAYOUT_NOT_ALLOWED');
  });

  it('lets only one of two requests made together take the same money', async () => {
    const who = await w.organiser();
    const amountMinor = PROCEEDS_MINOR + 50_000;

    const results = await Promise.all([
      w.payouts(who).send({ clientKey: randomUUID(), currency: 'NPR', amountMinor }),
      w.payouts(who).send({ clientKey: randomUUID(), currency: 'NPR', amountMinor }),
    ]);

    expect(results.map(({ status }) => status).sort((a, b) => a - b)).toEqual([201, 422]);
    expect(await w.available(who)).toBe(2 * PROCEEDS_MINOR - amountMinor);
  });
});

describe('who may ask, and who sees', () => {
  it('is the owner’s alone to ask for, and finance only reads', async () => {
    const who = await w.organiser({ orders: 1 });

    await w
      .payouts(who, who.finance)
      .send({ clientKey: randomUUID(), currency: 'NPR' })
      .expect(403);
    await w.payouts(who, who.door, 'get').expect(403);
    await w.payouts(who, who.finance, 'get').expect(200);
  });

  it("shows another organisation nothing of this one's", async () => {
    const who = await w.organiser({ orders: 1 });
    const other = await w.organiser({ orders: 1 });
    const payout = await w.ask(who);

    await w.payouts(other, other.owner, 'post', `/${payout.id}/cancel`).expect(404);
    await w.as(other.owner, 'get', `/organizations/${who.organizationId}/payouts`).expect(404);
  });
});

describe('a payout request’s key (decision 1057)', () => {
  it('asks for one payout however many times the same request is sent (decision 1057)', async () => {
    const who = await w.organiser();
    const body = { clientKey: randomUUID(), currency: 'NPR', amountMinor: PROCEEDS_MINOR };
    const first = bankPayoutSchema.parse((await w.payouts(who).send(body).expect(201)).body);
    // A retry after a lost answer, a double tap, and two taps at once: the one payout each time.
    const again = bankPayoutSchema.parse((await w.payouts(who).send(body).expect(201)).body);
    const together = await Promise.all([w.payouts(who).send(body), w.payouts(who).send(body)]);

    expect(again.id).toBe(first.id);
    expect(together.map(({ body: payout }) => bankPayoutSchema.parse(payout).id)).toEqual([
      first.id,
      first.id,
    ]);
    expect(await w.prisma.payout.count({ where: { organizationId: who.organizationId } })).toBe(1);
    expect(await w.available(who)).toBe(PROCEEDS_MINOR);
    expect(await w.ledgerKinds(first.id)).toEqual([['PAYOUT', -BigInt(PROCEEDS_MINOR)]]);
  });

  it('answers a request that left the amount out with the payout its key made', async () => {
    const who = await w.organiser();
    const clientKey = randomUUID();
    const first = bankPayoutSchema.parse(
      (await w.payouts(who).send({ clientKey, currency: 'NPR' }).expect(201)).body,
    );
    const again = bankPayoutSchema.parse(
      (await w.payouts(who).send({ clientKey, currency: 'NPR' }).expect(201)).body,
    );

    expect(again.id).toBe(first.id);
    expect(await w.available(who)).toBe(0);
  });

  it('refuses a key spent on another amount or currency, and pays nothing more', async () => {
    const who = await w.organiser();
    const clientKey = randomUUID();

    await w
      .payouts(who)
      .send({ clientKey, currency: 'NPR', amountMinor: PROCEEDS_MINOR })
      .expect(201);

    const response = await w
      .payouts(who)
      .send({ clientKey, currency: 'NPR', amountMinor: PROCEEDS_MINOR + 1_000 })
      .expect(409);

    expect(problemSchema.parse(response.body).code).toBe('REQUEST_KEY_REUSED');
    await w
      .payouts(who)
      .send({ clientKey, currency: 'GBP', amountMinor: PROCEEDS_MINOR })
      .expect(409);
    expect(await w.prisma.payout.count({ where: { organizationId: who.organizationId } })).toBe(1);
    expect(await w.available(who)).toBe(PROCEEDS_MINOR);
  });

  it('needs a key', async () => {
    const who = await w.organiser({ orders: 1 });

    await w.payouts(who).send({ currency: 'NPR' }).expect(422);
  });
});

describe('taking a request back', () => {
  it('returns the money while Mela has not approved it, and only then', async () => {
    const who = await w.organiser({ orders: 1 });
    const payout = await w.ask(who);

    const cancelled = bankPayoutSchema.parse(
      (await w.payouts(who, who.owner, 'post', `/${payout.id}/cancel`).expect(200)).body,
    );

    expect(cancelled.status).toBe('CANCELLED');
    expect(await w.available(who)).toBe(PROCEEDS_MINOR);
    expect(await w.ledgerKinds(payout.id)).toEqual([
      ['PAYOUT', -BigInt(PROCEEDS_MINOR)],
      ['PAYOUT_RETURNED', BigInt(PROCEEDS_MINOR)],
    ]);

    // A second cancel gives nothing back twice.
    await w.payouts(who, who.owner, 'post', `/${payout.id}/cancel`).expect(409);
    expect(await w.available(who)).toBe(PROCEEDS_MINOR);

    const next = await w.ask(who);

    await w.byStaff(next.id, 'approve').expect(200);
    await w.payouts(who, who.owner, 'post', `/${next.id}/cancel`).expect(409);
  });
});

describe('the ledger', () => {
  it('refuses a payout row that adds money, or one with no payout named', async () => {
    const who = await w.organiser({ orders: 1 });
    const payout = await w.ask(who);
    const row = {
      organizationId: who.organizationId,
      currency: 'NPR',
      occurredAt: new Date(),
    };

    await expect(
      w.prisma.ledgerEntry.create({
        data: {
          ...row,
          kind: 'PAYOUT',
          amountMinor: 1n,
          payoutId: payout.id,
          sourceKey: randomUUID(),
        },
      }),
    ).rejects.toThrow(/ledger_entry_sign/);
    await expect(
      w.prisma.ledgerEntry.create({
        data: { ...row, kind: 'PAYOUT', amountMinor: -1n, sourceKey: randomUUID() },
      }),
    ).rejects.toThrow(/ledger_entry_order_named/);
  });
});

/** As staff change it in the console, which also drops every process's cached copy. */
const setPolicy = (organizationId: string, change: object) =>
  w
    .as(w.staff, 'patch', `/platform/organizations/${organizationId}/policy`)
    .send({ ...change, reason: 'Testing how payouts follow the policy' })
    .expect(204);

describe('an organiser Mela knows', () => {
  it('can be paid a standard organiser’s proceeds once the hold after payment is over', async () => {
    const sale = await rupeeSale(w.app);

    await w.paidThroughEsewa(sale);
    await w.approveCheck(sale.organizationId);
    // Two days after payment by default (decision 491); the event itself is years away.
    await setPolicy(sale.organizationId, { payoutHoldDays: 0 });

    const response = await sale
      .asOwner('post', '/payouts')
      .send({ clientKey: randomUUID(), currency: 'NPR' })
      .expect(201);

    expect(response.body).toMatchObject({ amount: { amountMinor: PROCEEDS_MINOR } });
  });

  it('may be advanced up to its limit when trusted, and no further', async () => {
    const who = await w.organiser({ orders: 1 });

    // Trusted: held from the payment, here not at all, and advanced up to Rs 500 beyond it.
    await setPolicy(who.organizationId, {
      trustLevel: 'TRUSTED',
      payoutHoldDays: 0,
      advanceLimits: { NPR: 50_000 },
    });
    await w
      .payouts(who)
      .send({ clientKey: randomUUID(), currency: 'NPR', amountMinor: PROCEEDS_MINOR + 50_001 })
      .expect(422);
    await w
      .payouts(who)
      .send({ clientKey: randomUUID(), currency: 'NPR', amountMinor: PROCEEDS_MINOR + 50_000 })
      .expect(201);
    expect(await w.available(who)).toBe(-50_000);
  });
});
