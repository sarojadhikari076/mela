import { randomUUID } from 'node:crypto';

import { orderDetailSchema, problemSchema, vatSettingsSchema } from '@mela/contracts';
import { nepaliFiscalYear } from '@mela/i18n';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { EnvService } from '#core/config/env.service.js';

import { DocumentNumbers } from '../src/modules/invoices/index.js';
import { signOrder } from '../src/modules/orders/index.js';

import { addMember, assignToEvent, createAccount } from './support/accounts.js';
import { PayoutWorld } from './support/payouts.js';
import { rupeeSale, type RupeeSale } from './support/rupees.js';

/**
 * Decision 467: a rupee organisation gives its PAN, and charges 13% VAT only once registered.
 * Decision 468: every paid rupee order it sells, online or in cash at the door, gets an invoice in
 * its name, numbered without gaps in Nepal's fiscal year, in the transaction that pays the order.
 */
let w: PayoutWorld;

const PAN = '301234567';

const vat = (sale: RupeeSale, body: object) =>
  w.as(sale.owner, 'put', `/organizations/${sale.organizationId}/vat`).send(body);

async function withPan(sale: RupeeSale, vatRateBp = 0): Promise<void> {
  await vat(sale, { vatNumber: PAN, vatRateBp }).expect(200);
}

async function paidOrder(sale: RupeeSale): Promise<string> {
  await w.paidThroughEsewa(sale);

  const order = await w.prisma.order.findFirstOrThrow({
    where: { eventId: sale.event.id, kind: 'SALE' },
    orderBy: { paidAt: 'desc' },
  });

  return order.id;
}

const invoicesOf = (organizationId: string) =>
  w.prisma.invoice.findMany({ where: { organizationId }, orderBy: { number: 'asc' } });

beforeAll(async () => {
  w = await PayoutWorld.start();
});

afterAll(async () => {
  await w.app.close();
});

describe('a rupee organisation’s PAN and VAT', () => {
  it('takes a nine-digit PAN, at 13% once VAT-registered or 0% with a PAN alone', async () => {
    const sale = await rupeeSale(w.app);

    expect(
      vatSettingsSchema.parse(
        (await vat(sale, { vatNumber: '301 234 567', vatRateBp: 1300 })).body,
      ),
    ).toEqual({
      vatNumber: PAN,
      vatRateBp: 1300,
    });
    await vat(sale, { vatNumber: PAN, vatRateBp: 0 }).expect(200);
  });

  it('refuses a UK number, a UK rate, and a PAN of the wrong length', async () => {
    const sale = await rupeeSale(w.app);

    for (const body of [
      { vatNumber: 'GB123456789', vatRateBp: 1300 },
      { vatNumber: PAN, vatRateBp: 2000 },
      { vatNumber: '30123456', vatRateBp: 0 },
    ]) {
      const response = await vat(sale, body);

      expect(response.status).toBe(422);
      expect(problemSchema.parse(response.body).code).toBe('VALIDATION_FAILED');
    }
  });
});

describe('invoices', () => {
  it('numbers each paid order from 1 in the fiscal year, without gaps, under the PAN', async () => {
    const sale = await rupeeSale(w.app);

    await withPan(sale);

    const first = await paidOrder(sale);
    const second = await paidOrder(sale);
    const invoices = await invoicesOf(sale.organizationId);

    expect(invoices.map(({ orderId, number }) => [orderId, number])).toEqual([
      [first, 1],
      [second, 2],
    ]);
    expect(invoices[0]).toMatchObject({
      kind: 'INVOICE',
      fiscalYear: expect.stringMatching(/^\d{4}\/\d{2}$/) as string,
      sellerTaxNumber: PAN,
      ticketsMinor: 150_000,
      feesMinor: 7_500,
      totalMinor: 157_500,
      vatMinor: 0,
    });
  });

  it('gives every one of many orders paid at once its own number, with none skipped', async () => {
    const sale = await rupeeSale(w.app);

    await withPan(sale);
    await Promise.all(Array.from({ length: 6 }, () => w.paidThroughEsewa(sale)));

    const numbers = (await invoicesOf(sale.organizationId)).map(({ number }) => number);

    expect(numbers).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('is a tax invoice, with the VAT inside the tickets, once the organiser charges VAT', async () => {
    const sale = await rupeeSale(w.app);

    await withPan(sale, 1300);

    const orderId = await paidOrder(sale);
    const order = await w.prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    const [invoice] = await invoicesOf(sale.organizationId);

    expect(invoice).toMatchObject({
      kind: 'TAX_INVOICE',
      vatRateBp: 1300,
      vatMinor: order.vatMinor,
    });
    expect(order.vatMinor).toBeGreaterThan(0);
  });

  it('is issued for a cash sale at the door too', async () => {
    const sale = await rupeeSale(w.app);
    const door = await createAccount(w.app);

    await withPan(sale);
    await addMember(w.app, sale.organizationId, door, 'door_staff');
    await assignToEvent(w.app, sale.organizationId, sale.event.id, door);

    const { orderId } = (
      await w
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
        .expect(201)
    ).body as { orderId: string };

    expect((await invoicesOf(sale.organizationId)).map((invoice) => invoice.orderId)).toEqual([
      orderId,
    ]);
  });

  it('is not issued by an organiser that hasn’t given its PAN', async () => {
    const sale = await rupeeSale(w.app);

    await paidOrder(sale);

    expect(await invoicesOf(sale.organizationId)).toEqual([]);
  });

  it('can never be changed or removed once issued', async () => {
    const sale = await rupeeSale(w.app);

    await withPan(sale);
    await paidOrder(sale);

    const [invoice] = await invoicesOf(sale.organizationId);

    await expect(
      w.prisma.invoice.update({ where: { id: invoice?.id }, data: { buyerName: 'Someone else' } }),
    ).rejects.toThrow(/append-only/);
    await expect(w.prisma.invoice.delete({ where: { id: invoice?.id } })).rejects.toThrow(
      /append-only/,
    );
  });
});

describe('invoices beside receipts', () => {
  it('keeps its numbers when the same organisation numbers receipts too (decision 720)', async () => {
    const sale = await rupeeSale(w.app);
    const numbers = w.app.get(DocumentNumbers);
    const receipt = () =>
      w.prisma.$transaction((transaction) =>
        numbers.next(transaction, {
          organizationId: sale.organizationId,
          series: 'RECEIPT',
          fiscalYear: nepaliFiscalYear(new Date()),
        }),
      );

    await withPan(sale);
    await receipt();
    await receipt();

    const first = await paidOrder(sale);

    await receipt();

    const second = await paidOrder(sale);

    expect(
      (await invoicesOf(sale.organizationId)).map(({ orderId, number }) => [orderId, number]),
    ).toEqual([
      [first, 1],
      [second, 2],
    ]);
  });
});

describe('reading an invoice', () => {
  it('is the buyer’s by their order’s signed link, and the organiser’s from the order', async () => {
    const sale = await rupeeSale(w.app);

    await withPan(sale);

    const orderId = await paidOrder(sale);
    const order = await w.prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    const token = signOrder(orderId, w.app.get(EnvService).get('TICKET_SIGNING_SECRET'));
    const buyer = await w
      .as(sale.owner, 'get', `/orders/${order.code}/invoice.pdf?language=ne`)
      .set('x-order-token', token)
      .expect(200);

    expect(buyer.headers['content-type']).toBe('application/pdf');
    expect((buyer.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
    await w
      .as(sale.owner, 'get', `/orders/${order.code}/invoice.pdf`)
      .set('x-order-token', 'forged')
      .expect(404);

    const detail = orderDetailSchema.parse(
      (await sale.asOwner('get', `/orders/${orderId}`).expect(200)).body,
    );

    expect(detail.invoice).toMatchObject({ kind: 'INVOICE', number: 1 });
    await sale.asOwner('get', `/orders/${orderId}/invoice.pdf`).expect(200);
  });

  it('shows another organisation nothing', async () => {
    const sale = await rupeeSale(w.app);
    const other = await rupeeSale(w.app);

    await withPan(sale);

    const orderId = await paidOrder(sale);

    await w
      .as(
        other.owner,
        'get',
        `/organizations/${other.organizationId}/orders/${orderId}/invoice.pdf`,
      )
      .expect(404);
  });
});
