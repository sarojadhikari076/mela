import { randomUUID } from 'node:crypto';

import {
  doorFeePaymentSchema,
  doorFeesOwedListSchema,
  ledgerSummarySchema,
  problemSchema,
  type DoorFeesOwed,
} from '@mela/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { addMember, assignToEvent, createAccount, type Account } from './support/accounts.js';
import { PayoutWorld, type Organiser } from './support/payouts.js';
import { rupeeSale, type RupeeSale } from './support/rupees.js';

/**
 * Decision 470: Mela's fee on a door sale is owed until a paid payout nets it or the organiser
 * pays Mela directly. Staff record that payment, which settles every door fee still owed in the
 * currency and credits the ledger with exactly what it settled.
 */
let w: PayoutWorld;

/** Mela's 5% of a Rs 1,500 door sale. */
const FEE_MINOR = 7_500;

async function doorSale(sale: RupeeSale, door: Account): Promise<string> {
  const response = await w
    .as(
      door,
      'post',
      `/organizations/${sale.organizationId}/events/${sale.event.id}/box-office/sales`,
    )
    .send({
      key: randomUUID(),
      lines: [{ ticketTypeId: sale.ticketId, quantity: 1 }],
      payment: 'CASH',
    })
    .expect(201);

  return (response.body as { orderId: string }).orderId;
}

async function withDoor(sale: RupeeSale): Promise<Account> {
  const door = await createAccount(w.app);

  await addMember(w.app, sale.organizationId, door, 'door_staff');
  await assignToEvent(w.app, sale.organizationId, sale.event.id, door);

  return door;
}

async function owedBy(organizationId: string): Promise<DoorFeesOwed | undefined> {
  const { items } = doorFeesOwedListSchema.parse(
    (await w.as(w.support, 'get', '/platform/door-fees?pageSize=100').expect(200)).body,
  );

  return items.find(({ organization }) => organization.id === organizationId);
}

const pay = (organizationId: string, body: object, account = w.staff) =>
  w.as(account, 'post', `/platform/door-fees/${organizationId}/paid`).send(body);

async function feesOwed(sale: RupeeSale | Organiser): Promise<number | undefined> {
  const { currencies } = ledgerSummarySchema.parse(
    (await sale.asOwner('get', '/ledger').expect(200)).body,
  );

  return currencies.find(({ currency }) => currency === 'NPR')?.boxOfficeFeesOwed.amountMinor;
}

beforeAll(async () => {
  w = await PayoutWorld.start();
});

afterAll(async () => {
  await w.app.close();
});

describe('door fees owed to Mela', () => {
  it('lists each organisation’s unsettled door fees, and settles them all when paid', async () => {
    const sale = await rupeeSale(w.app);
    const door = await withDoor(sale);
    const first = await doorSale(sale, door);

    await doorSale(sale, door);

    expect(await owedBy(sale.organizationId)).toMatchObject({
      currency: 'NPR',
      sales: 2,
      amount: { amountMinor: 2 * FEE_MINOR },
    });
    expect(await feesOwed(sale)).toBe(2 * FEE_MINOR);

    const payment = doorFeePaymentSchema.parse(
      (
        await pay(sale.organizationId, { currency: 'NPR', reference: 'NABIL-2026-77001' }).expect(
          200,
        )
      ).body,
    );

    expect(payment).toMatchObject({ sales: 2, amount: { amountMinor: 2 * FEE_MINOR } });
    expect(await owedBy(sale.organizationId)).toBeUndefined();
    expect(await feesOwed(sale)).toBe(0);
    expect(
      (await w.prisma.order.findUniqueOrThrow({ where: { id: first } })).feeSettledAt,
    ).not.toBeNull();
    expect(
      await w.prisma.ledgerEntry.findMany({
        where: { organizationId: sale.organizationId, kind: 'BOX_OFFICE_FEE_PAID' },
      }),
    ).toEqual([
      expect.objectContaining({ amountMinor: BigInt(2 * FEE_MINOR), memo: 'NABIL-2026-77001' }),
    ]);
    expect(
      await w.prisma.platformAuditEntry.count({
        where: { targetId: sale.organizationId, action: 'DOOR_FEES_PAID' },
      }),
    ).toBe(1);
  });

  it('settles nothing twice: a second payment finds nothing owed', async () => {
    const sale = await rupeeSale(w.app);

    await doorSale(sale, await withDoor(sale));
    await pay(sale.organizationId, { currency: 'NPR', reference: 'NABIL-2026-77002' }).expect(200);

    const again = await pay(sale.organizationId, {
      currency: 'NPR',
      reference: 'NABIL-2026-77003',
    });

    expect(again.status).toBe(409);
    expect(problemSchema.parse(again.body).code).toBe('NO_DOOR_FEES_OWED');
  });

  it('owes nothing once a paid payout has netted the fees', async () => {
    const who = await w.organiser({ orders: 1, atTheDoor: true });

    expect(await feesOwed(who)).toBe(FEE_MINOR);

    const payout = await w.ask(who);

    await w.byStaff(payout.id, 'approve').expect(200);
    await w.bankFile([payout.id]).expect(200);
    await w.byStaff(payout.id, 'paid', { reference: 'NABIL-2026-77004' }).expect(200);

    expect(await feesOwed(who)).toBe(0);
    expect(await owedBy(who.organizationId)).toBeUndefined();
  });

  it('is read by any staff, recorded only by an admin, and only with the bank’s reference', async () => {
    const sale = await rupeeSale(w.app);

    await doorSale(sale, await withDoor(sale));
    await pay(sale.organizationId, { currency: 'NPR', reference: 'NABIL-1' }, w.support).expect(
      403,
    );
    await pay(sale.organizationId, { currency: 'NPR', reference: 'abc' }).expect(422);
    await pay('not-an-organisation', { currency: 'NPR', reference: 'NABIL-2026-77005' }).expect(
      409,
    );
  });

  it('gives the organiser a statement of every door fee and when it was settled', async () => {
    const sale = await rupeeSale(w.app);

    await doorSale(sale, await withDoor(sale));
    await pay(sale.organizationId, { currency: 'NPR', reference: 'NABIL-2026-77006' }).expect(200);

    const response = await sale.asOwner('get', '/ledger/door-fees?currency=NPR').expect(200);
    const [header, line] = response.text.split('\r\n');

    expect(header).toBe("Sold,Order,Event,Mela's fee (NPR),Settled");
    expect(line).toContain('75.00');
    expect(line).toMatch(/,\d{4}-\d{2}-\d{2}T[^,]+$/);
  });
});
