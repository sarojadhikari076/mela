import { randomUUID } from 'node:crypto';

import {
  ledgerStatementSchema,
  ledgerSummarySchema,
  type CreatedCheckout,
  type LedgerSummary,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '#core/database/prisma.service.js';

import {
  addMember,
  assignToEvent,
  createAccount,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { FakeEsewa } from './support/fake-esewa.js';
import { FakeKhalti } from './support/fake-khalti.js';
import { BUYER_PAYS_MINOR, rupeeCheckout, rupeeSale, type RupeeSale } from './support/rupees.js';

/**
 * Decision 463: the ledger records what Mela owes each organiser for money it collected, and what
 * each owes Mela for door sales, in the transactions that move the money, once each.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let esewa: FakeEsewa;
let sale: RupeeSale;
let door: Account;
let finance: Account;

/** Rs 1,500 with Nepal's 5% passed on: Mela keeps Rs 75 of the Rs 1,575 the buyer pays. */
const PROCEEDS_MINOR = 150_000;
const FEE_MINOR = BUYER_PAYS_MINOR - PROCEEDS_MINOR;

const http = () => request(app.getHttpServer());
const as = (account: Account, method: 'get' | 'post', path: string, organizationId?: string) =>
  http()
    [method](`/v1/organizations/${organizationId ?? sale.organizationId}${path}`)
    .set('Cookie', account.cookie)
    .set('Origin', DASHBOARD_ORIGIN);
const withToken = (call: request.Test, { token }: CreatedCheckout) =>
  call.set('x-checkout-token', token);

const confirm = (started: CreatedCheckout) =>
  withToken(http().post(`/v1/checkouts/${started.id}/payment/confirm`), started).expect(200);

/** A rupee checkout paid through eSewa and confirmed, which writes its order. */
async function paidThroughEsewa(): Promise<{ orderId: string; started: CreatedCheckout }> {
  const started = await rupeeCheckout(app, sale);

  await withToken(http().post(`/v1/checkouts/${started.id}/payment`), started)
    .send({ provider: 'ESEWA' })
    .expect(200);
  esewa.pay(esewa.latestFor(started.id)?.[0] ?? '');
  await confirm(started);

  const order = await prisma.order.findUniqueOrThrow({ where: { checkoutId: started.id } });

  return { orderId: order.id, started };
}

const doorSale = () =>
  as(door, 'post', `/events/${sale.event.id}/box-office/sales`)
    .send({
      key: randomUUID(),
      lines: [{ ticketTypeId: sale.ticketId, quantity: 1 }],
      payment: 'CASH',
    })
    .expect(201);

const entriesFor = (orderId: string) =>
  prisma.ledgerEntry.findMany({ where: { orderId }, orderBy: { occurredAt: 'asc' } });

async function summary(account: Account = sale.owner): Promise<LedgerSummary> {
  return ledgerSummarySchema.parse((await as(account, 'get', '/ledger').expect(200)).body);
}

beforeAll(async () => {
  esewa = new FakeEsewa();
  app = await createHttpApp(undefined, undefined, { khalti: new FakeKhalti(), esewa });
  prisma = app.get(PrismaService);
  sale = await rupeeSale(app, { trustLevel: 'NEW' });
  door = await createAccount(app);
  finance = await createAccount(app);

  await addMember(app, sale.organizationId, door, 'door_staff');
  await assignToEvent(app, sale.organizationId, sale.event.id, door);
  await addMember(app, sale.organizationId, finance, 'finance');
});

afterAll(async () => {
  await app.close();
});

describe('what an order puts on the ledger', () => {
  it("credits an order Mela collected with its proceeds, once, however often it's confirmed", async () => {
    const { orderId, started } = await paidThroughEsewa();

    // The confirmation page, the webhook and reconciliation all race to say the same thing.
    await Promise.all([confirm(started), confirm(started)]);

    expect(await entriesFor(orderId)).toEqual([
      expect.objectContaining({
        kind: 'SALE_PROCEEDS',
        amountMinor: BigInt(PROCEEDS_MINOR),
        currency: 'NPR',
        organizationId: sale.organizationId,
        sourceKey: `SALE_PROCEEDS:${orderId}`,
      }),
    ]);
  });

  it("debits a door sale with Mela's fee, and gives it back when the sale is cancelled", async () => {
    const { orderId } = (await doorSale()).body as { orderId: string };

    expect(await entriesFor(orderId)).toEqual([
      expect.objectContaining({ kind: 'BOX_OFFICE_FEE', amountMinor: -BigInt(FEE_MINOR) }),
    ]);

    await as(sale.owner, 'post', `/orders/${orderId}/cancel`)
      .send({ returnToSale: true })
      .expect(204);

    expect((await entriesFor(orderId)).map(({ kind, amountMinor }) => [kind, amountMinor])).toEqual(
      [
        ['BOX_OFFICE_FEE', -BigInt(FEE_MINOR)],
        ['BOX_OFFICE_FEE_REVERSED', BigInt(FEE_MINOR)],
      ],
    );
  });

  it('changes nothing when an order Mela collected is cancelled, since the money stays', async () => {
    const { orderId } = await paidThroughEsewa();

    await as(sale.owner, 'post', `/orders/${orderId}/cancel`)
      .send({ returnToSale: false })
      .expect(204);

    expect((await entriesFor(orderId)).map(({ kind }) => kind)).toEqual(['SALE_PROCEEDS']);
  });
});

describe('the ledger itself', () => {
  it('refuses to change or remove a row, so a balance can only be corrected by another', async () => {
    const [entry] = await prisma.ledgerEntry.findMany({
      where: { organizationId: sale.organizationId },
      take: 1,
    });

    await expect(
      prisma.ledgerEntry.update({ where: { id: entry?.id }, data: { amountMinor: 1n } }),
    ).rejects.toThrow(/append-only/);
    await expect(prisma.ledgerEntry.delete({ where: { id: entry?.id } })).rejects.toThrow(
      /append-only/,
    );
  });

  it('refuses a row whose sign is wrong for its kind', async () => {
    const { orderId } = await paidThroughEsewa();

    await expect(
      prisma.ledgerEntry.create({
        data: {
          organizationId: sale.organizationId,
          currency: 'NPR',
          kind: 'SALE_PROCEEDS',
          amountMinor: -1n,
          orderId,
          sourceKey: `SALE_PROCEEDS:${randomUUID()}`,
          occurredAt: new Date(),
        },
      }),
    ).rejects.toThrow(/ledger_entry_sign/);
  });
});

describe('reading the ledger', () => {
  it("holds proceeds until a week after the event's end, and takes door fees off at once", async () => {
    const before = (await summary()).currencies[0];

    await paidThroughEsewa();
    await doorSale();

    const after = (await summary()).currencies[0];
    const owed = (before?.boxOfficeFeesOwed.amountMinor ?? 0) + FEE_MINOR;

    expect(after).toMatchObject({
      currency: 'NPR',
      held: { amountMinor: (before?.held.amountMinor ?? 0) + PROCEEDS_MINOR },
      boxOfficeFeesOwed: { amountMinor: owed },
      // The event ends on 4 July 2030 at 22:00, so its proceeds come out a week later.
      nextReleaseAt: '2030-07-11T22:00:00.000Z',
    });
    expect(after?.available.amountMinor).toBe(-owed);
    expect(after?.balance.amountMinor).toBe(
      (after?.held.amountMinor ?? 0) + (after?.available.amountMinor ?? 0),
    );
  });

  it('lists entries newest first, with the order and event each came from', async () => {
    const { orderId } = await paidThroughEsewa();
    const statement = ledgerStatementSchema.parse(
      (await as(finance, 'get', '/ledger/entries?currency=NPR&pageSize=10').expect(200)).body,
    );
    const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });

    expect(statement.items[0]).toMatchObject({
      kind: 'SALE_PROCEEDS',
      amount: { amountMinor: PROCEEDS_MINOR, currency: 'NPR' },
      order: { id: orderId, code: order.code },
      event: { id: sale.event.id },
      availableAt: '2030-07-11T22:00:00.000Z',
    });
    expect(statement.total).toBeGreaterThanOrEqual(statement.items.length);
  });

  it('downloads the whole statement as CSV, oldest first, with amounts in rupees', async () => {
    const response = await as(sale.owner, 'get', '/ledger/export?currency=NPR').expect(200);
    const [header, first] = response.text.split('\r\n');

    expect(response.headers['content-type']).toMatch(/text\/csv/);
    expect(header).toBe('Date,Type,Order,Event,Amount (NPR),Available from,Note');
    expect(first).toContain('SALE_PROCEEDS');
    expect(first).toContain('1500.00');
  });

  it("is the owner's, admins' and finance's to read, and not the door's", async () => {
    await summary(finance);
    await as(door, 'get', '/ledger').expect(403);
  });

  it("shows another organisation nothing of this one's", async () => {
    const other = await rupeeSale(app, { trustLevel: 'NEW' });

    expect(
      ledgerSummarySchema.parse((await other.asOwner('get', '/ledger').expect(200)).body),
    ).toEqual({ currencies: [], hold: { basis: 'EVENT_END', days: 7 } });
    await as(other.owner, 'get', '/ledger').expect(404);
  });
});
