import { randomUUID } from 'node:crypto';

import {
  orderDetailSchema,
  problemSchema,
  refundByHandListSchema,
  type CreatedCheckout,
  type PaymentProviderId,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import { OrdersRepository } from '../src/modules/orders/index.js';
import { RefundSettlement } from '../src/modules/refunds/application/refund-settlement.service.js';
import { TicketIssuer } from '../src/modules/ticketing/index.js';

import { createAccount, DASHBOARD_ORIGIN, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { FakeEsewa } from './support/fake-esewa.js';
import { FakeKhalti } from './support/fake-khalti.js';
import { BUYER_PAYS_MINOR, rupeeCheckout, rupeeSale, type RupeeSale } from './support/rupees.js';

/**
 * Decision 465: rupee orders can be refunded. A whole Khalti payment goes back through Khalti's
 * refund call, asked first whether it already has; everything else, eSewa's and part of a Khalti
 * payment, waits for Mela's staff to send it from the wallet's portal within seven days. Either
 * way the organiser's ledger is debited their share once it has gone.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let esewa: FakeEsewa;
let khalti: FakeKhalti;
let sale: RupeeSale;
let staff: Account;

/** Rs 1,500 with Nepal's 5% passed on: Mela keeps Rs 75 of the Rs 1,575 the buyer pays. */
const FEE_MINOR = BUYER_PAYS_MINOR - 150_000;

const http = () => request(app.getHttpServer());
const withToken = (call: request.Test, { token }: CreatedCheckout) =>
  call.set('x-checkout-token', token);
const asStaff = (method: 'get' | 'post', path: string) =>
  http()[method](`/v1${path}`).set('Cookie', staff.cookie).set('Origin', DASHBOARD_ORIGIN);

async function paid(provider: PaymentProviderId): Promise<string> {
  const started = await rupeeCheckout(app, sale);

  await withToken(http().post(`/v1/checkouts/${started.id}/payment`), started)
    .send({ provider })
    .expect(200);

  if (provider === 'ESEWA') {
    esewa.pay(esewa.latestFor(started.id)?.[0] ?? '');
  } else {
    const [pidx] = [...khalti.payments.entries()].find(([, payment]) =>
      payment.purchaseOrderId.startsWith(started.id),
    ) ?? [''];

    khalti.pay(pidx);
  }

  await withToken(http().post(`/v1/checkouts/${started.id}/payment/confirm`), started).expect(200);

  const { id } = await prisma.order.findUniqueOrThrow({ where: { checkoutId: started.id } });
  // The worker issues tickets; here nothing runs it, and a refund takes tickets back.
  const record = await app.get(OrdersRepository, { strict: false }).find(id);

  await app.get(TicketIssuer, { strict: false }).issue(record as never);

  return id;
}

const refund = (orderId: string, body: object) =>
  sale.asOwner('post', `/orders/${orderId}/refunds`).send({
    clientKey: randomUUID(),
    reason: 'REQUESTED_BY_CUSTOMER',
    ...body,
  });

const refundsOf = (orderId: string) => prisma.refund.findMany({ where: { orderId } });
const ledgerOf = (orderId: string) =>
  prisma.ledgerEntry.findMany({ where: { orderId }, orderBy: { occurredAt: 'asc' } });

async function detail(orderId: string) {
  return orderDetailSchema.parse(
    (await sale.asOwner('get', `/orders/${orderId}`).expect(200)).body,
  );
}

beforeAll(async () => {
  esewa = new FakeEsewa();
  khalti = new FakeKhalti();
  app = await createHttpApp(undefined, undefined, { khalti, esewa });
  prisma = app.get(PrismaService);
  sale = await rupeeSale(app);
  staff = await createAccount(app);
  await prisma.user.update({ where: { id: staff.id }, data: { platformRole: 'ADMIN' } });
});

afterAll(async () => {
  await app.close();
});

describe('a whole Khalti payment', () => {
  it('goes back through Khalti, and debits the organiser their share once it has', async () => {
    const orderId = await paid('KHALTI');

    expect((await detail(orderId)).refundable.amountMinor).toBe(BUYER_PAYS_MINOR);

    await refund(orderId, { kind: 'FULL', includeFees: true, returnToSale: true }).expect(201);

    const [made] = await refundsOf(orderId);

    expect(made).toMatchObject({ status: 'SUCCEEDED', byHand: false });
    expect(khalti.refunds).toHaveLength(1);
    expect((await detail(orderId)).status).toBe('REFUNDED');
    // Mela gave its fee back with the rest, so the organiser gives back only what they had.
    expect((await ledgerOf(orderId)).map(({ kind, amountMinor }) => [kind, amountMinor])).toEqual([
      ['SALE_PROCEEDS', BigInt(BUYER_PAYS_MINOR - FEE_MINOR)],
      ['REFUND', -BigInt(BUYER_PAYS_MINOR - FEE_MINOR)],
    ]);
  });

  it("isn't sent again when Khalti says it has already gone, as after a crash", async () => {
    const orderId = await paid('KHALTI');
    const before = khalti.refunds.length;
    const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    const pidx = order.paymentReference ?? '';
    const payment = khalti.payments.get(pidx);

    // The money went, and then the process stopped before saying so.
    if (payment) {
      khalti.payments.set(pidx, { ...payment, status: 'Refunded' });
    }

    // The whole payment, its fee too: anything less isn't Khalti's to send (decision 465).
    await refund(orderId, { kind: 'FULL', includeFees: true }).expect(201);
    await app.get(RefundSettlement).sweep();

    expect(khalti.refunds).toHaveLength(before);
    expect((await refundsOf(orderId))[0]?.status).toBe('SUCCEEDED');
  });
});

describe('a refund sent by hand', () => {
  it('waits for staff for an eSewa order, and changes nothing until it has gone', async () => {
    const orderId = await paid('ESEWA');

    await refund(orderId, { kind: 'FULL', includeFees: false }).expect(201);

    const [made] = await refundsOf(orderId);

    expect(made).toMatchObject({ status: 'PENDING', byHand: true });
    expect((await detail(orderId)).status).toBe('PAID');
    expect((await ledgerOf(orderId)).map(({ kind }) => kind)).toEqual(['SALE_PROCEEDS']);

    const queue = refundByHandListSchema.parse(
      (await asStaff('get', '/platform/refunds?pageSize=100').expect(200)).body,
    );
    const row = queue.items.find(({ id }) => id === made?.id);

    expect(row).toMatchObject({ provider: 'ESEWA', amount: { currency: 'NPR' } });
    expect(Date.parse(row?.dueAt ?? '') - Date.parse(row?.createdAt ?? '')).toBe(
      7 * 24 * 60 * 60 * 1000,
    );
  });

  it('is settled when staff say it was sent, with the reference, as any refund is', async () => {
    const orderId = await paid('ESEWA');

    await refund(orderId, { kind: 'FULL', includeFees: false }).expect(201);

    const [made] = await refundsOf(orderId);

    await asStaff('post', `/platform/refunds/${made?.id ?? ''}/sent`)
      .send({ reference: 'ESW-RF-0042' })
      .expect(200);

    expect(await prisma.refund.findUniqueOrThrow({ where: { id: made?.id } })).toMatchObject({
      status: 'SUCCEEDED',
      handReference: 'ESW-RF-0042',
    });
    expect((await detail(orderId)).status).toBe('REFUNDED');
    // Mela kept its fee, so the organiser gives back the whole of what the buyer got back.
    expect((await ledgerOf(orderId)).at(-1)).toMatchObject({
      kind: 'REFUND',
      amountMinor: -BigInt(BUYER_PAYS_MINOR - FEE_MINOR),
    });
    expect(
      await prisma.platformAuditEntry.count({
        where: { action: 'REFUND_SENT_BY_HAND', details: { path: ['refundId'], equals: made?.id } },
      }),
    ).toBe(1);
  });

  it('fails with the reason staff give, and leaves the order and the ledger as they were', async () => {
    const orderId = await paid('ESEWA');

    await refund(orderId, { kind: 'FULL' }).expect(201);

    const [made] = await refundsOf(orderId);

    await asStaff('post', `/platform/refunds/${made?.id ?? ''}/failed`)
      .send({ reason: "The buyer's eSewa account is closed." })
      .expect(200);

    expect((await refundsOf(orderId))[0]).toMatchObject({
      status: 'FAILED',
      failureReason: "The buyer's eSewa account is closed.",
    });
    expect((await detail(orderId)).status).toBe('PAID');
    expect((await ledgerOf(orderId)).map(({ kind }) => kind)).toEqual(['SALE_PROCEEDS']);
  });

  it('is how part of a Khalti payment goes back, since Khalti only refunds a whole one safely', async () => {
    const orderId = await paid('KHALTI');
    const before = khalti.refunds.length;

    await refund(orderId, { kind: 'AMOUNT', amountMinor: 50_000 }).expect(201);

    expect((await refundsOf(orderId))[0]).toMatchObject({ status: 'PENDING', byHand: true });
    expect(khalti.refunds).toHaveLength(before);
  });

  it("can't be marked twice, or once it's done", async () => {
    const orderId = await paid('ESEWA');

    await refund(orderId, { kind: 'FULL' }).expect(201);

    const [made] = await refundsOf(orderId);
    const path = `/platform/refunds/${made?.id ?? ''}`;

    await asStaff('post', `${path}/sent`).send({ reference: 'ESW-RF-1' }).expect(200);

    const refused = await asStaff('post', `${path}/failed`)
      .send({ reason: 'Clicked the wrong one by mistake.' })
      .expect(409);

    expect(problemSchema.parse(refused.body).code).toBe('REFUND_NOT_WAITING');
  });

  it("is staff's to send, and an admin's to mark", async () => {
    const support = await createAccount(app);
    const outsider = await createAccount(app);

    await prisma.user.update({ where: { id: support.id }, data: { platformRole: 'SUPPORT' } });

    const as = (account: Account, method: 'get' | 'post', path: string) =>
      http()[method](`/v1${path}`).set('Cookie', account.cookie).set('Origin', DASHBOARD_ORIGIN);

    await as(support, 'get', '/platform/refunds').expect(200);
    await as(support, 'post', `/platform/refunds/${randomUUID()}/sent`)
      .send({ reference: 'ESW-RF-9' })
      .expect(403);
    await as(outsider, 'get', '/platform/refunds').expect(404);
  });
});
