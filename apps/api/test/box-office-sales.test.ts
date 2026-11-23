import { randomUUID } from 'node:crypto';

import { boxOfficeSaleSchema, problemSchema } from '@mela/contracts';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { Clock } from '#core/time/clock.js';

import { boxOfficeSteps, startBoxOffice, type BoxOffice } from './support/box-office.js';
import { fakeEmails } from './support/emails.js';
import { orderPaidHandler } from './support/handlers.js';
import { BUYER_PAYS_MINOR } from './support/rupees.js';

/** Rs 1,500 with Nepal's 5% passed on, which is Mela's fee on it. */
const FEE_MINOR = BUYER_PAYS_MINOR - 150_000;

/**
 * Decision 456: a sale at the door is priced exactly as online, on the same inventory, order and
 * tickets, paid in cash, to the organiser's QR or on their terminal, with Mela's fee owed; and a
 * retry on a flaky connection is the same sale.
 */
let office: BoxOffice;

const { sell, pool } = boxOfficeSteps(() => office);
const saleOf = (body: unknown) => boxOfficeSaleSchema.parse(body);

beforeAll(async () => {
  office = await startBoxOffice();
});

beforeEach(() => {
  office.sms.reset();
  vi.restoreAllMocks();
});

afterAll(async () => {
  await office.app.close();
});

describe('a sale at the door', () => {
  it('charges the all-in price online buyers pay, and records Mela’s fee as owed', async () => {
    const before = await pool();
    const sale = saleOf((await sell(office.door, 2).expect(201)).body);

    expect(sale).toMatchObject({
      total: { amountMinor: 2 * BUYER_PAYS_MINOR, currency: 'NPR' },
      payment: 'CASH',
      isEmailed: false,
      isTexted: false,
    });
    expect(sale.tickets).toHaveLength(2);
    expect(sale.tickets[0]?.qrSvg).toMatch(/^<svg/);

    const order = await office.prisma.order.findUniqueOrThrow({ where: { id: sale.orderId } });

    expect(order).toMatchObject({
      kind: 'BOX_OFFICE',
      doorPayment: 'CASH',
      soldById: office.door.id,
      buyerFeeMinor: 2 * FEE_MINOR,
      platformFeeMinor: 2 * FEE_MINOR,
      feeSettledAt: null,
      paymentProvider: null,
    });
    expect((await pool()).sold).toBe(before.sold + 2);
    expect(
      await office.prisma.issuedTicket.count({ where: { orderId: sale.orderId, status: 'VALID' } }),
    ).toBe(2);
  });

  it('is the same sale when the same key is sent twice, even at once', async () => {
    const key = randomUUID();
    const before = await pool();
    const [first, second] = await Promise.all([
      sell(office.door, 1, { key }),
      sell(office.door, 1, { key }),
    ]);

    expect([first.status, second.status]).toEqual([201, 201]);
    expect(saleOf(first.body).orderCode).toBe(saleOf(second.body).orderCode);
    expect((await pool()).sold).toBe(before.sold + 1);
    expect((await sell(office.door, 1, { key }).expect(201)).body).toMatchObject({
      orderCode: saleOf(first.body).orderCode,
    });
  });

  it('refuses a key spent on a different cart or way of paying, and sells nothing more', async () => {
    const key = randomUUID();
    const before = await pool();
    const first = saleOf((await sell(office.door, 1, { key }).expect(201)).body);

    // The cart was edited after a send the phone lost the answer to: not the first receipt.
    const edited = await sell(office.door, 2, { key }).expect(409);

    expect(problemSchema.parse(edited.body).code).toBe('REQUEST_KEY_REUSED');
    await sell(office.door, 1, { key, payment: 'QR' }).expect(409);
    expect((await pool()).sold).toBe(before.sold + 1);

    // The same cart is the same sale, however its lines were split or who is named as buyer.
    const { ticketId } = office.sale;
    const resent = await sell(office.door, 1, {
      key,
      lines: [{ ticketTypeId: ticketId, quantity: 1 }],
      buyer: { firstName: 'Sita' },
    }).expect(201);

    expect(saleOf(resent.body).orderCode).toBe(first.orderCode);
  });

  it('knows the same tickets sent as two lines for the sale they were sold as', async () => {
    const key = randomUUID();
    const { ticketId } = office.sale;
    const first = saleOf((await sell(office.door, 2, { key }).expect(201)).body);
    const split = await sell(office.door, 2, {
      key,
      lines: [
        { ticketTypeId: ticketId, quantity: 1 },
        { ticketTypeId: ticketId, quantity: 1 },
      ],
    }).expect(201);

    expect(saleOf(split.body).orderCode).toBe(first.orderCode);
  });

  it('texts the tickets for the SMS fee, and emails them, to whoever the buyer names', async () => {
    const emails = fakeEmails();
    const sale = saleOf(
      (
        await sell(office.door, 1, {
          buyer: {
            firstName: 'Sita',
            lastName: 'Gurung',
            email: 'sita@example.com',
            phone: '9801234567',
            phoneCountry: 'NP',
          },
          payment: 'QR',
        }).expect(201)
      ).body,
    );

    expect(sale).toMatchObject({
      total: { amountMinor: BUYER_PAYS_MINOR + 1_000 },
      isEmailed: true,
      isTexted: true,
    });

    await orderPaidHandler(office.app, emails.sender).handle({ orderId: sale.orderId });

    expect(office.sms.sent.map(({ to, tag }) => [to, tag])).toEqual([
      ['+9779801234567', 'tickets'],
    ]);
    expect(emails.sent.map(({ to }) => to)).toEqual(['sita@example.com']);
  });
});

describe('what the buyer takes away', () => {
  it('prints the tickets at receipt width for a counter, and at A4 for anything else', async () => {
    const sale = saleOf((await sell(office.door, 2).expect(201)).body);
    const pdf = (format: string) =>
      request(office.app.getHttpServer())
        .get(`/v1/orders/${sale.orderCode}/tickets.pdf?format=${format}`)
        .set('x-order-token', sale.orderToken)
        .buffer(true)
        .parse((response, done) => {
          const chunks: Buffer[] = [];

          response.on('data', (chunk: Buffer) => chunks.push(chunk));
          response.on('end', () => {
            done(null, Buffer.concat(chunks));
          });
        })
        .expect(200);
    const receipt = (await pdf('receipt')).body as Buffer;
    const a4 = (await pdf('a4')).body as Buffer;

    expect(receipt.subarray(0, 4).toString()).toBe('%PDF');
    // One 80 mm slip a ticket, and one A4 page a ticket.
    expect(receipt.toString('latin1').match(/\/MediaBox \[0 0 226\.77/g)).toHaveLength(2);
    expect(a4.toString('latin1').match(/\/MediaBox \[0 0 595\.28/g)).toHaveLength(2);
  });

  it('refuses a number Mela does not text', async () => {
    const refused = await sell(office.door, 1, {
      buyer: { phone: '01 4412345', phoneCountry: 'NP' },
    }).expect(422);

    expect(problemSchema.parse(refused.body).code).toBe('PHONE_NOT_TEXTABLE');
  });

  it('sells nothing once the event is over', async () => {
    vi.spyOn(office.app.get(Clock), 'now').mockReturnValue(new Date('2031-01-01T00:00:00Z'));

    const refused = await sell(office.door, 1).expect(409);

    expect(problemSchema.parse(refused.body).code).toBe('BOX_OFFICE_CLOSED');
  });

  it('never sells more than is left, however it is asked', async () => {
    const { capacity, held, sold, allocated } = await pool();
    const left = capacity - held - sold - allocated;
    // Twenty at a time is the most one sale holds; together these ask for more than is left.
    const attempts = await Promise.all(
      Array.from({ length: Math.ceil(left / 20) + 1 }, () => sell(office.door, 20)),
    );

    expect(attempts.some(({ status }) => status === 409)).toBe(true);

    const after = await pool();

    expect(after.held + after.sold + after.allocated).toBeLessThanOrEqual(after.capacity);
  });
});
