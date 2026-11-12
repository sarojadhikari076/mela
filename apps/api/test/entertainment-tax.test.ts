import { entertainmentTaxReportSchema, type EntertainmentTaxReport } from '@mela/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { addMember, createAccount } from './support/accounts.js';
import { PayoutWorld } from './support/payouts.js';
import { rupeeSale, type RupeeSale } from './support/rupees.js';

/**
 * Decision 469: what an organiser owes its municipality in entertainment tax, per event: the
 * admissions it kept, at their price without VAT or Mela's fees, taxed at a rate it can change.
 */
let w: PayoutWorld;

const report = async (sale: RupeeSale, query = ''): Promise<EntertainmentTaxReport> =>
  entertainmentTaxReportSchema.parse(
    (await sale.asOwner('get', `/tax/entertainment${query}`).expect(200)).body,
  );

async function paidOrders(sale: RupeeSale, count: number): Promise<string[]> {
  for (let index = 0; index < count; index += 1) {
    await w.paidThroughEsewa(sale);
  }

  const orders = await w.prisma.order.findMany({
    where: { eventId: sale.event.id },
    orderBy: { paidAt: 'asc' },
  });

  return orders.map(({ id }) => id);
}

beforeAll(async () => {
  w = await PayoutWorld.start();
});

afterAll(async () => {
  await w.app.close();
});

describe('the entertainment-tax report', () => {
  it('taxes each event’s admissions at 5% unless told otherwise, without Mela’s fees', async () => {
    const sale = await rupeeSale(w.app);

    await paidOrders(sale, 2);

    expect(await report(sale)).toMatchObject({
      currency: 'NPR',
      rateBp: 500,
      lines: [
        {
          event: { id: sale.event.id },
          tickets: 2,
          // Two Rs 1,500 tickets; the Rs 75 each buyer paid Mela is not the organiser's sale.
          admissions: { amountMinor: 300_000 },
          tax: { amountMinor: 15_000 },
        },
      ],
      total: { tickets: 2, admissions: { amountMinor: 300_000 }, tax: { amountMinor: 15_000 } },
    });
    expect((await report(sale, '?rateBp=300')).total.tax.amountMinor).toBe(9_000);
  });

  it('leaves out an order that was cancelled, since no admission was kept', async () => {
    const sale = await rupeeSale(w.app);
    const [first] = await paidOrders(sale, 2);

    await sale
      .asOwner('post', `/orders/${first ?? ''}/cancel`)
      .send({ returnToSale: true })
      .expect(204);

    expect((await report(sale)).total).toMatchObject({
      tickets: 1,
      admissions: { amountMinor: 150_000 },
    });
  });

  it('taxes the admission without the VAT inside it, once the organiser charges VAT', async () => {
    const sale = await rupeeSale(w.app);

    await w
      .as(sale.owner, 'put', `/organizations/${sale.organizationId}/vat`)
      .send({ vatNumber: '301234567', vatRateBp: 1300 })
      .expect(200);
    await paidOrders(sale, 1);

    // Rs 1,500 with 13% inside is Rs 1,327.43 of admission; 5% of that is Rs 66.37.
    expect((await report(sale)).total).toMatchObject({
      admissions: { amountMinor: 132_743 },
      tax: { amountMinor: 6_637 },
    });
  });

  it('counts only what was paid in the days asked for', async () => {
    const sale = await rupeeSale(w.app);

    await paidOrders(sale, 1);

    expect((await report(sale, '?from=2099-01-01')).lines).toEqual([]);
    expect((await report(sale, '?to=2099-01-01')).total.tickets).toBe(1);
  });

  it('downloads as CSV, with a total, for an accountant', async () => {
    const sale = await rupeeSale(w.app);

    await paidOrders(sale, 1);

    const response = await sale.asOwner('get', '/tax/entertainment/export').expect(200);
    const [header, , total] = response.text.split('\r\n');

    expect(header).toBe('Event,First show,Tickets,Admissions (NPR),Rate,Tax (NPR)');
    expect(total).toBe('Total,,1,1500.00,5%,75.00');
  });

  it('is for owners, admins and finance, and refuses a rate past 50%', async () => {
    const sale = await rupeeSale(w.app);
    const finance = await createAccount(w.app);
    const door = await createAccount(w.app);
    const path = `/organizations/${sale.organizationId}/tax/entertainment`;

    await addMember(w.app, sale.organizationId, finance, 'finance');
    await addMember(w.app, sale.organizationId, door, 'door_staff');

    await w.as(finance, 'get', path).expect(200);
    await w.as(door, 'get', path).expect(403);
    await sale.asOwner('get', '/tax/entertainment?rateBp=6000').expect(422);
  });
});
