import {
  allocationListSchema,
  boxOfficeEventListSchema,
  boxOfficeReportSchema,
  problemSchema,
} from '@mela/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { boxOfficeSteps, startBoxOffice, type BoxOffice } from './support/box-office.js';
import { ticketTypePayload } from './support/payloads.js';
import { BUYER_PAYS_MINOR } from './support/rupees.js';

/**
 * Decision 457: an outlet or agent is a Seller, who sells only what was set aside for them. Places
 * set aside leave online sale under the pool's own guard, go back when handed back, and never fall
 * below what was sold. Each seller's takings are reported by how they were paid.
 */
let office: BoxOffice;

const { as, sell, allocate, setAside, report, events, pool } = boxOfficeSteps(() => office);
/** A second ticket, on its own pool, which `sells no ticket…` makes. */
let doorPriceId: string;
const codeOf = (body: unknown) => problemSchema.parse(body).code;

beforeAll(async () => {
  office = await startBoxOffice();
});

afterAll(async () => {
  await office.app.close();
});

describe('a seller', () => {
  it('has nothing to sell, and no event to sell at, until something is set aside', async () => {
    expect(boxOfficeEventListSchema.parse((await events(office.seller).expect(200)).body)).toEqual({
      items: [],
    });
    // Not on the event yet, so it isn't there for them at all, as for door staff.
    await sell(office.seller, 1).expect(404);
  });

  it('sells what was set aside for them, which online buyers can no longer take', async () => {
    const before = await pool();
    const saved = allocationListSchema.parse((await allocate(office.seller, 3).expect(200)).body);

    expect(saved.items).toEqual([expect.objectContaining({ quantity: 3, sold: 0, left: 3 })]);
    expect((await pool()).allocated).toBe(before.allocated + 3);

    const [listed] = boxOfficeEventListSchema.parse(
      (await events(office.seller).expect(200)).body,
    ).items;

    expect(listed?.tickets).toEqual([
      expect.objectContaining({
        available: 3,
        isAllocated: true,
        price: { amountMinor: BUYER_PAYS_MINOR, currency: 'NPR' },
      }),
    ]);

    await sell(office.seller, 2, { payment: 'QR' }).expect(201);

    const after = await pool();

    expect(after.allocated).toBe(before.allocated + 1);
    expect(after.sold).toBe(before.sold + 2);
    expect(codeOf((await sell(office.seller, 2).expect(409)).body)).toBe('ALLOCATION_SOLD_OUT');
  });

  it('sells no ticket that was not set aside for them, even with open stock left', async () => {
    const category = await office.sale
      .asOwner('post', `/events/${office.sale.event.id}/ticket-categories`)
      .send({ name: 'Door', description: '' })
      .expect(201);
    const other = await office.sale
      .asOwner('post', `/events/${office.sale.event.id}/ticket-types`)
      .send(
        ticketTypePayload((category.body as { id: string }).id, {
          name: 'Door price',
          priceMinor: 200_000,
          currency: 'NPR',
        }),
      )
      .expect(201);
    doorPriceId = (other.body as { id: string }).id;

    const refused = await sell(office.seller, 1, {
      lines: [{ ticketTypeId: doorPriceId, quantity: 1 }],
    }).expect(403);

    expect(codeOf(refused.body)).toBe('NOT_ALLOCATED');
  });

  it('can be handed fewer back, never below what they sold', async () => {
    expect(codeOf((await allocate(office.seller, 1).expect(422)).body)).toBe(
      'ALLOCATION_BELOW_SOLD',
    );

    const before = await pool();

    await allocate(office.seller, 2).expect(200);
    expect((await pool()).allocated).toBe(before.allocated - 1);
  });

  it('can be given no more than is left for everyone', async () => {
    const { capacity } = await pool();

    await allocate(office.seller, capacity + 1).expect(409);
  });

  it('can do nothing else: no scanning, no orders, no setting places aside', async () => {
    await as(office.seller, 'get', '/checkin/events').expect(403);
    await as(office.seller, 'get', '/orders').expect(403);
    await as(office.seller, 'put', `/events/${office.sale.event.id}/allocations`)
      .send({
        userId: office.seller.id,
        items: [{ ticketTypeId: office.sale.ticketId, quantity: 9 }],
      })
      .expect(403);
  });
});

describe('several tickets at once', () => {
  it('are set aside in one save, or none of them if one can’t be', async () => {
    const before = await pool();
    const both = (doorPrice: number) => [
      { ticketTypeId: office.sale.ticketId, quantity: 4 },
      { ticketTypeId: doorPriceId, quantity: doorPrice },
    ];

    // More Door price than there is refuses the save whole, so the first ticket doesn't move.
    const refused = await setAside(office.seller, both(100_000)).expect(409);

    expect(codeOf(refused.body)).toBe('INSUFFICIENT_CAPACITY');
    expect((await pool()).allocated).toBe(before.allocated);

    const saved = allocationListSchema.parse(
      (await setAside(office.seller, both(2)).expect(200)).body,
    );

    expect(saved.items.map(({ ticketTypeId, quantity }) => [ticketTypeId, quantity])).toEqual(
      expect.arrayContaining([
        [office.sale.ticketId, 4],
        [doorPriceId, 2],
      ]),
    );
    expect((await pool()).allocated).toBe(before.allocated + 2);

    // None of a ticket they sold none of takes it off their list.
    await setAside(office.seller, [{ ticketTypeId: doorPriceId, quantity: 0 }]).expect(200);

    const listed = allocationListSchema.parse(
      (
        await as(office.sale.owner, 'get', `/events/${office.sale.event.id}/allocations`).expect(
          200,
        )
      ).body,
    );

    expect(listed.items.map(({ ticketTypeId }) => ticketTypeId)).toEqual([office.sale.ticketId]);
  });

  it('can’t name a ticket twice', async () => {
    await setAside(office.seller, [
      { ticketTypeId: doorPriceId, quantity: 1 },
      { ticketTypeId: doorPriceId, quantity: 2 },
    ]).expect(422);
  });
});

describe('the takings', () => {
  it('show each seller what they took, by how it was paid, and Mela’s fee owed', async () => {
    await sell(office.door, 1).expect(201);
    await sell(office.door, 1, { payment: 'CARD' }).expect(201);

    const all = boxOfficeReportSchema.parse((await report(office.sale.owner).expect(200)).body);
    const door = all.sellers.find(({ userId }) => userId === office.door.id);
    const seller = all.sellers.find(({ userId }) => userId === office.seller.id);

    expect(door).toMatchObject({
      orders: 2,
      tickets: 2,
      cash: { amountMinor: BUYER_PAYS_MINOR },
      card: { amountMinor: BUYER_PAYS_MINOR },
      total: { amountMinor: 2 * BUYER_PAYS_MINOR },
      feeOwed: { amountMinor: 2 * (BUYER_PAYS_MINOR - 150_000) },
    });
    expect(seller).toMatchObject({
      orders: 1,
      tickets: 2,
      qr: { amountMinor: 2 * BUYER_PAYS_MINOR },
    });
    expect(all.total.amountMinor).toBe(4 * BUYER_PAYS_MINOR);
  });

  it('show a seller only their own', async () => {
    const own = boxOfficeReportSchema.parse((await report(office.seller).expect(200)).body);

    expect(own.sellers.map(({ userId }) => userId)).toEqual([office.seller.id]);
  });

  it('count in the event’s sales like any other order', async () => {
    const sales = await as(
      office.sale.owner,
      'get',
      `/events/${office.sale.event.id}/sales`,
    ).expect(200);

    expect((sales.body as { orderCount: number }).orderCount).toBe(3);
  });
});

type AllocationCount = { quantity: number; sold: number };

describe('at the same moment', () => {
  const sellersAllocation = () =>
    office.prisma.allocation.findFirstOrThrow({
      where: { userId: office.seller.id, ticketTypeId: office.sale.ticketId },
    });

  it('sells a seller’s last place once, however many of their devices try', async () => {
    const { sold } = await sellersAllocation();

    await allocate(office.seller, sold + 1).expect(200);

    const before = await pool();
    const responses = await Promise.all(Array.from({ length: 4 }, () => sell(office.seller, 1)));

    expect(responses.filter(({ status }) => status === 201)).toHaveLength(1);
    expect(
      responses.filter(({ status }) => status !== 201).map(({ body }) => codeOf(body)),
    ).toEqual(Array.from({ length: 3 }, () => 'ALLOCATION_SOLD_OUT'));
    expect(await pool()).toMatchObject({
      allocated: before.allocated - 1,
      sold: before.sold + 1,
    });
  });

  it('sells while a manager changes the allocation, and both land without deadlock', async () => {
    const start = await sellersAllocation();

    await allocate(office.seller, start.sold + 6).expect(200);

    const before = { pool: await pool(), allocation: await sellersAllocation() };
    const responses = await Promise.all([
      ...Array.from({ length: 4 }, () => sell(office.seller, 1)),
      ...[10, 11, 12].map((more) => allocate(office.seller, start.sold + more)),
    ]);

    expect(responses.map(({ status }) => status).sort((a, b) => a - b)).toEqual([
      200, 200, 200, 201, 201, 201, 201,
    ]);

    const after = { pool: await pool(), allocation: await sellersAllocation() };
    const left = ({ quantity, sold }: AllocationCount) => quantity - sold;

    expect(after.allocation.sold - before.allocation.sold).toBe(4);
    expect(after.pool.sold - before.pool.sold).toBe(4);
    expect(after.pool.allocated - before.pool.allocated).toBe(
      left(after.allocation) - left(before.allocation),
    );
  });
});
