import { randomUUID } from 'node:crypto';

import { accountReportedIssueSchema } from '@mela/contracts';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { EnvService } from '#core/config/env.service.js';

import { writeBuyerPush } from '../src/modules/notifications/index.js';
import { signOrder } from '../src/modules/orders/index.js';

import {
  anyAddress,
  createAccount,
  DASHBOARD_ORIGIN,
  TEST_PASSWORD,
  type Account,
} from './support/accounts.js';
import { fakeEmails } from './support/emails.js';
import { orderPaidHandler } from './support/handlers.js';
import { MelaPushDesk } from './support/mela-push-desk.js';
import { eventPayload } from './support/payloads.js';
import { phoneSaleSteps, startPhoneSale, type PhoneSale } from './support/phone-sale.js';
import { pushesTo } from './support/push-desk.js';

/**
 * Mela's pushes (doc 23's Push, decision 1050): to every account that reaches what happened through
 * a contact it proved, on its phones signed in to Mela, less anyone who switched that push off. A
 * push says what happened and where, and never a code, an amount, a number or an address.
 */
let phoneSale: PhoneSale;
const emails = fakeEmails();
const desk = new MelaPushDesk(() => phoneSale.app);
const { http, paidWithEmail } = phoneSaleSteps(() => phoneSale);

const as = (account: Account) => (method: 'post' | 'patch', path: string) =>
  http()[method](`/v1${path}`).set('Cookie', account.cookie).set('Origin', DASHBOARD_ORIGIN);

/** A paid order with its tickets issued, as the worker does once it is paid. */
async function boughtBy(email: string) {
  const order = await paidWithEmail(email);

  await orderPaidHandler(phoneSale.app, emails.sender).handle({ orderId: order.id });

  return order;
}

/** Another session for the same person, as a second app on the same phone has. */
async function signedInAgain(account: Account): Promise<Account> {
  const response = await http()
    .post('/v1/auth/sign-in/email')
    .set('X-Forwarded-For', anyAddress())
    .set('Origin', DASHBOARD_ORIGIN)
    .send({ email: account.email, password: TEST_PASSWORD })
    .expect(200);

  return { ...account, cookie: response.headers['set-cookie'] as unknown as string[] };
}

/** Nothing a lock screen should show: no code, no amount, no number, no address. */
function expectNothingPrivate(words: string, code: string) {
  expect(words).not.toContain(code);
  expect(words).not.toMatch(/\d{4,}|@|Rs|£/);
}

beforeAll(async () => {
  phoneSale = await startPhoneSale();
});

beforeEach(async () => {
  // Each test starts from what it writes itself.
  await desk.deliver();
});

afterAll(async () => {
  await phoneSale.app.close();
});

describe('Mela’s pushes', () => {
  it('tell a buyer their tickets are ready in Mela alone, opening the order, and nobody else', async () => {
    const buyer = await createAccount(phoneSale.app);
    const stranger = await createAccount(phoneSale.app);

    await desk.register(buyer).expect(200);
    await desk.register(stranger).expect(200);
    // The same person signed in to Mela Business too, which is never sent Mela's pushes.
    await desk.register(await signedInAgain(buyer), 'business').expect(200);

    const order = await boughtBy(buyer.email);
    const sent = await desk.deliver();
    const [push, ...more] = pushesTo(sent, buyer);

    expect(more).toHaveLength(0);
    expect(push?.title).toBe('Your tickets are ready');
    expect(push?.data).toEqual({ userId: buyer.id, path: `/order/${order.code}` });
    expectNothingPrivate(`${push?.title ?? ''} ${push?.body ?? ''}`, order.code);
    expect(pushesTo(sent, stranger)).toHaveLength(0);
  });

  it('send nothing to someone who switched that push off', async () => {
    const buyer = await createAccount(phoneSale.app);

    await desk.register(buyer).expect(200);
    await as(buyer)('patch', '/me/preferences')
      .send({ pushes: { TICKETS_READY: false } })
      .expect(200);
    await boughtBy(buyer.email);

    expect(pushesTo(await desk.deliver(), buyer)).toHaveLength(0);
  });

  it('tell whoever reported a problem that the organiser replied, opening the report', async () => {
    const buyer = await createAccount(phoneSale.app);
    const order = await boughtBy(buyer.email);

    await desk.register(buyer).expect(200);
    await desk.deliver();

    const { reference } = accountReportedIssueSchema.parse(
      (
        await as(buyer)('post', '/account/issues')
          .set(
            'x-order-token',
            signOrder(order.id, phoneSale.app.get(EnvService).get('TICKET_SIGNING_SECRET')),
          )
          .send({
            kind: 'TICKETS_ENTRY',
            summary: 'My second ticket won’t scan',
            name: 'Odalys Fenwright',
            email: buyer.email,
            slug: phoneSale.sale.event.slug,
            orderCode: order.code,
          })
          .expect(201)
      ).body,
    );
    const issue = await phoneSale.prisma.issue.findUniqueOrThrow({ where: { reference } });

    await phoneSale.sale
      .asOwner('post', `/issues/${issue.id}/messages`)
      .send({ body: 'Show it at gate B and we’ll let you in.' })
      .expect(200);

    const [push] = pushesTo(await desk.deliver(), buyer);

    expect(push?.title).toBe('A reply to your report');
    expect(push?.data).toEqual({ userId: buyer.id, path: `/problem/${reference}` });
    expect(push?.body).not.toContain('gate B');
  });
});

describe('Mela’s pushes about an event or a family', () => {
  it('tell buyers once each that their event moved, and that it was cancelled', async () => {
    const buyer = await createAccount(phoneSale.app);

    await boughtBy(buyer.email);
    await boughtBy(buyer.email);
    await desk.register(buyer).expect(200);
    await desk.deliver();

    const { id, version } = await phoneSale.prisma.event.findUniqueOrThrow({
      where: { id: phoneSale.sale.event.id },
    });

    await as(phoneSale.sale.owner)(
      'patch',
      `/organizations/${phoneSale.sale.organizationId}/events/${id}`,
    )
      .set('If-Match', String(version))
      .send(
        eventPayload({
          refundPolicy: 'UP_TO_7_DAYS',
          startsAt: new Date(Date.parse('2027-02-01T18:00:00Z')).toISOString(),
          endsAt: new Date(Date.parse('2027-02-01T23:00:00Z')).toISOString(),
        }),
      )
      .expect(200);

    const moved = pushesTo(await desk.deliver(), buyer);

    expect(moved.map(({ title }) => title)).toEqual(['Your event has changed']);

    await phoneSale.prisma.outboxEvent.create({
      data: {
        topic: 'event.cancelled',
        payload: { eventId: id, organizationId: phoneSale.sale.organizationId },
      },
    });

    expect(pushesTo(await desk.deliver(), buyer).map(({ title }) => title)).toEqual([
      'Your event is cancelled',
    ]);
  });

  it('tell a family’s host of a household’s answer and a blessing, by the number they proved', async () => {
    const host = await createAccount(phoneSale.app);
    const other = await createAccount(phoneSale.app);
    const phone = `+97798${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
    const bookingId = randomUUID();
    const householdId = randomUUID();
    const { organizationId } = phoneSale.sale;

    const { currency } = await phoneSale.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { currency: true },
    });

    await phoneSale.prisma.booking.create({
      data: {
        id: bookingId,
        organizationId,
        currency,
        familyName: 'Shrestha',
        familyPhone: phone,
        occasion: 'WEDDING',
        source: 'WALK_IN',
      },
    });
    await phoneSale.prisma.household.create({
      data: { id: householdId, organizationId, bookingId, name: 'The Thapas', invited: 4 },
    });
    await phoneSale.prisma.buyerContact.create({
      data: { userId: host.id, kind: 'PHONE', value: phone, provedAt: new Date() },
    });
    await desk.register(host).expect(200);
    await desk.register(other).expect(200);

    await phoneSale.prisma.$transaction(async (transaction) => {
      await writeBuyerPush(transaction, { kind: 'HOUSEHOLD_ANSWERED', bookingId, householdId });
      await writeBuyerPush(transaction, { kind: 'BLESSING_WAITING', bookingId });
    });

    const sent = await desk.deliver();
    const toHost = pushesTo(sent, host);

    expect(toHost.map(({ data }) => data.path)).toEqual([
      `/function/${bookingId}/guests`,
      `/function/${bookingId}/abroad`,
    ]);
    expect(toHost[0]?.body).toContain('The Thapas');
    expect(toHost.some(({ body }) => body.includes(phone))).toBe(false);
    expect(pushesTo(sent, other)).toHaveLength(0);
  });
});
