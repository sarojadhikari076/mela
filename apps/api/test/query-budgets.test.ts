import { randomUUID } from 'node:crypto';

import { createdCheckoutSchema, type CreatedCheckout } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { OrdersRepository } from '../src/modules/orders/index.js';
import { TicketIssuer } from '../src/modules/ticketing/index.js';

import {
  connectPayouts,
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { FakeStripe } from './support/fake-stripe.js';
import { buyerPayload, eventPayload, ticketTypePayload } from './support/payloads.js';
import { QueryLog } from './support/query-log.js';

const choice = (name: string, capacity: number | null) => ({
  id: null,
  name,
  priceChangeMinor: 0,
  currency: 'GBP',
  capacity,
});

/** Sends a signed-in owner's request, as the dashboard would. */
type OwnerCall = (method: 'post' | 'put', path: string) => request.Test;

type Catalog = {
  event: { id: string; slug: string };
  paid: { id: string };
  free: { id: string };
  sizes: { id: string; choices: { id: string }[] };
};

/**
 * A published event of modest shape: two categories, four tickets and a size option with stock.
 * Each budget below is for this shape, since a basket's holds are one update per pool.
 */
async function publishedCatalog(
  as: OwnerCall,
  orgPath: string,
  queries: QueryLog,
): Promise<Catalog> {
  const event = (
    await as('post', `${orgPath}/events`)
      .send(eventPayload({ refundPolicy: 'UP_TO_7_DAYS' }))
      .expect(201)
  ).body as Catalog['event'];
  const eventPath = `${orgPath}/events/${event.id}`;
  const created = async <Body>(path: string, body: object) =>
    (await as('post', `${eventPath}/${path}`).send(body).expect(201)).body as Body;
  const general = (
    await created<{ id: string }>('ticket-categories', { name: 'General', description: '' })
  ).id;
  const extras = (
    await created<{ id: string }>('ticket-categories', { name: 'Extras', description: '' })
  ).id;
  const sizes = await created<Catalog['sizes']>('option-groups', {
    name: 'T-shirt size',
    description: '',
    type: 'SINGLE_CHOICE',
    scope: 'PER_ITEM',
    isRequired: false,
    isSensitive: false,
    choices: [choice('Small', 50), choice('Large', null)],
  });
  const ticket = (categoryId: string, change: object) =>
    created<{ id: string }>('ticket-types', ticketTypePayload(categoryId, change));
  const paid = await ticket(general, { optionGroupIds: [sizes.id] });

  await ticket(general, { name: 'Day Pass', priceMinor: 1200 });

  const free = await ticket(general, { name: 'Community', kind: 'FREE', priceMinor: 0 });

  await ticket(extras, { name: 'Parking', priceMinor: 800 });

  const { version } = await queries.client.event.findUniqueOrThrow({ where: { id: event.id } });

  await as('post', `${eventPath}/publish`).set('If-Match', String(version)).expect(200);

  return { event, paid, free, sizes };
}

/** On failure, what was sent, one table per line, so the new round trip is easy to find. */
const listed = (statements: string[]) =>
  statements
    .map((sql) => /(?:FROM|INTO|UPDATE)\s+"?(?:public"\.")?(\w+)/.exec(sql)?.[1] ?? sql.trim())
    .join('\n');

/** Two of the ticket with a size, and one free: three pools, so three holds. */
const basketOf = ({ paid, free, sizes }: Catalog) => [
  { ticketTypeId: paid.id, quantity: 2, choiceIds: [sizes.choices[0]?.id] },
  { ticketTypeId: free.id, quantity: 1, choiceIds: [] },
];

/**
 * Every query on these paths is a round trip to the deployed database, a network hop away, and
 * each runs while a buyer waits or a door phone holds its queue. A local run hides that, because a
 * query here takes well under a millisecond, so these count statements instead of timing them.
 */
describe('round trips on the hot paths', () => {
  let app: INestApplication<App>;
  let queries: QueryLog;
  let owner: Account;
  let organizationId: string;
  let event: { id: string; slug: string };
  let paid: { id: string };
  let free: { id: string };
  let sizes: { id: string; choices: { id: string }[] };

  const http = () => request(app.getHttpServer());
  const orgPath = () => `/v1/organizations/${organizationId}`;
  const eventPath = () => `${orgPath()}/events/${event.id}`;
  const as = (method: 'post' | 'put', path: string) =>
    http()[method](path).set('Cookie', owner.cookie).set('Origin', DASHBOARD_ORIGIN);

  async function startCheckout(lines: object[]): Promise<CreatedCheckout> {
    const created = await http()
      .post('/v1/checkouts')
      .send({ eventSlug: event.slug, clientKey: randomUUID(), deviceKey: randomUUID(), lines })
      .expect(201);

    return createdCheckoutSchema.parse(created.body);
  }

  const withToken = (call: request.Test, { token }: CreatedCheckout) =>
    call.set('x-checkout-token', token);

  /** One free order of `quantity` tickets, issued, as the door would find them. */
  async function issuedTickets(quantity: number): Promise<string[]> {
    const checkout = await startCheckout([{ ticketTypeId: free.id, quantity, choiceIds: [] }]);

    await withToken(http().patch(`/v1/checkouts/${checkout.id}`), checkout)
      .send(buyerPayload())
      .expect(200);
    await withToken(http().post(`/v1/checkouts/${checkout.id}/payment`), checkout).expect(200);

    const prisma = queries.client;
    const order = await prisma.order.findUniqueOrThrow({ where: { checkoutId: checkout.id } });

    await app
      .get(TicketIssuer, { strict: false })
      .issue((await app.get(OrdersRepository, { strict: false }).find(order.id)) as never);

    const tickets = await prisma.issuedTicket.findMany({ where: { orderId: order.id } });

    return tickets.map(({ id }) => id);
  }

  beforeAll(async () => {
    const stripe = new FakeStripe();

    stripe.state = { chargesEnabled: true, payoutsEnabled: true, detailsDue: false };
    queries = new QueryLog();
    app = await createHttpApp(stripe, queries);
    owner = await createAccount(app);
    ({ id: organizationId } = await createOrganization(app, owner));
    await connectPayouts(app, organizationId);

    ({ event, paid, free, sizes } = await publishedCatalog(as, orgPath(), queries));
  });

  afterAll(async () => {
    await app.close();
  });

  async function expectAtMost(budget: number, work: () => Promise<unknown>) {
    const statements = await queries.during(work);

    expect(statements.length, listed(statements)).toBeLessThanOrEqual(budget);
  }

  // Was 27: the event three times, the tickets twice, the options three times.
  it('lists the tickets for sale in 13', async () => {
    await expectAtMost(13, () =>
      http().get(`/v1/public/events/${event.slug}/availability`).expect(200),
    );
  });

  // Was 43. The holds are one update per pool, in pool order, which is what stops a deadlock.
  it('starts a checkout in 26', async () => {
    await expectAtMost(26, () => startCheckout(basketOf({ event, paid, free, sizes })));
  });

  // Was 14.
  it('saves the buyer’s details in 10, and starts payment in 8', async () => {
    const checkout = await startCheckout(basketOf({ event, paid, free, sizes }));

    await expectAtMost(10, () =>
      withToken(http().patch(`/v1/checkouts/${checkout.id}`), checkout)
        .send(buyerPayload())
        .expect(200),
    );
    await expectAtMost(8, () =>
      withToken(http().post(`/v1/checkouts/${checkout.id}/payment`), checkout).expect(200),
    );
  });

  /**
   * Was 16 fixed and about 17 a scan, so a phone back from an hour offline with 500 scans waited on
   * some 8,500 queries in a row. Now the reads are once a batch, and a scan is its own admission:
   * the insert, the order's timeline and the commit, because the insert is what settles a race with
   * another door.
   */
  it('syncs offline scans in 17 and 3 a scan', async () => {
    const gate = await as('post', `${eventPath()}/gates`)
      .send({ name: 'Main', ticketTypeIds: [] })
      .expect(201);
    const gateId = (gate.body as { id: string }).id;
    const sync = (ticketIds: string[]) =>
      queries.during(() =>
        as('post', `${eventPath()}/checkin/sync`)
          .send({
            deviceId: `phone-${randomUUID().slice(0, 6)}`,
            scans: ticketIds.map((ticketId) => ({
              clientId: randomUUID(),
              ticketId,
              gateId,
              method: 'QR',
              scannedAt: new Date().toISOString(),
            })),
          })
          .expect(200),
      );
    const five = await sync(await issuedTickets(5));
    const ten = await sync(await issuedTickets(10));

    expect(ten.length - five.length, listed(ten)).toBeLessThanOrEqual(3 * 5);
    expect(ten.length, listed(ten)).toBeLessThanOrEqual(17 + 3 * 10);
  });
});
