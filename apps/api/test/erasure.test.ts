import { randomUUID } from 'node:crypto';

import { erasureResultSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { BuyerDataEmailHandler } from '../src/modules/privacy/application/buyer-data-email.handler.js';
import { BuyerDataRepository } from '../src/modules/privacy/infrastructure/buyer-data.repository.js';
import { TicketLookupsRepository } from '../src/modules/ticketing/infrastructure/ticket-lookups.repository.js';

import { connectPayouts, createAccount, createOrganization } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { NO_REGISTRY } from './support/handlers.js';
import { eventPayload } from './support/payloads.js';

/**
 * Distinctive on purpose. The guardrail below scans whole tables rather than this buyer's own
 * rows, because a table nobody remembered to erase is exactly what it has to catch, and a name
 * like "Ada" would turn up in another test's data.
 */
const FIRST_NAME = 'Zephyrine';
const LAST_NAME = 'Quibblesworth';
const FULL_NAME = `${FIRST_NAME} ${LAST_NAME}`;
const PHONE = '07700 918273';

describe('a buyer asks to be forgotten', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let handler: BuyerDataEmailHandler;
  let eventId: string;
  let organizationId: string;
  const emails = fakeEmails();
  const { send } = emails;

  const http = () => request(app.getHttpServer());
  const ask = (email: string, purpose: 'access' | 'erasure') =>
    http().post('/v1/buyer-data').send({ email, purpose });
  const erase = (email: string, code: string) =>
    http().post('/v1/buyer-data/erasure').send({ email, code });
  const codeSentTo = (to: string) =>
    send.mock.calls.findLast(([email]) => email.to === to)?.[0].subject.slice(0, 6) ?? '';

  const address = () => `erasure-${randomUUID().slice(0, 8)}@example.com`;

  /** Separate top-level writes, because a nested one can't set a composite tenant key (doc 20). */
  async function addOrder(email: string) {
    const order = await prisma.order.create({
      data: {
        organizationId,
        eventId,
        checkoutId: randomUUID(),
        code: `ME-${randomUUID().slice(0, 6).toUpperCase()}`,
        status: 'PAID',
        firstName: FIRST_NAME,
        lastName: LAST_NAME,
        email,
        phone: PHONE,
        addressLine1: '12 Fathomwell Lane',
        city: 'Bristol',
        postcode: 'ZQ1 9XV',
        country: 'GB',
        subtotalMinor: 2500,
        discountMinor: 0,
        buyerFeeMinor: 150,
        vatMinor: 30,
        totalMinor: 2680,
        platformFeeMinor: 134,
        currency: 'GBP',
        feeMode: 'PASS_ON',
        vatRateBp: 2000,
        pricingVersion: 1,
        paymentProvider: 'STRIPE',
        paymentReference: `pi_${randomUUID().slice(0, 10)}`,
        paidAt: new Date(),
      },
    });

    const item = await prisma.orderItem.create({
      data: {
        orderId: order.id,
        ticketTypeId: randomUUID(),
        nameSnapshot: 'Weekend Pass',
        itemType: 'ADMISSION',
        unitPriceMinor: 2500,
        quantity: 1,
        discountMinor: 0,
        buyerFeeMinor: 150,
        vatRateBp: 2000,
        attendees: [{ 'Full name': FULL_NAME, Email: email }],
      },
    });

    await prisma.orderAnswer.create({
      data: {
        organizationId,
        eventId,
        orderId: order.id,
        orderItemId: item.id,
        question: 'Any access requirements?',
        answer: 'Ramp at the rear gate, no steps',
        isSensitive: true,
      },
    });

    await prisma.issuedTicket.create({
      data: {
        organizationId,
        eventId,
        orderId: order.id,
        orderItemId: item.id,
        position: 0,
        name: 'Weekend Pass',
        manualCode: randomUUID().slice(0, 8).toUpperCase(),
        keyId: 'test',
        attendeeName: FULL_NAME,
        attendeeEmail: email,
      },
    });

    // The address written down a second time, which is what doc 20 said to go looking for.
    await prisma.orderEvent.create({
      data: {
        organizationId,
        orderId: order.id,
        type: 'TICKETS_EMAILED',
        actorName: FULL_NAME,
        data: { to: email },
        occurredAt: new Date(),
      },
    });

    return order;
  }

  async function addCheckout(email: string) {
    const checkout = await prisma.checkout.create({
      data: {
        organizationId,
        eventId,
        clientKey: randomUUID(),
        deviceKey: randomUUID(),
        clientAddress: '192.0.2.251',
        status: 'EXPIRED',
        firstName: FIRST_NAME,
        lastName: LAST_NAME,
        email,
        phone: PHONE,
        addressLine1: '12 Fathomwell Lane',
        postcode: 'ZQ1 9XV',
        orderAnswers: [{ question: 'Dietary needs?', answer: 'Severe sesame allergy' }],
        currency: 'GBP',
        feeMode: 'PASS_ON',
        vatRateBp: 2000,
        expiresAt: new Date(),
      },
    });

    await prisma.checkoutItem.create({
      data: {
        checkoutId: checkout.id,
        ticketTypeId: randomUUID(),
        name: 'Weekend Pass',
        unitPriceMinor: 2500,
        quantity: 1,
        answers: [{ question: 'Dietary needs?', answer: 'Severe sesame allergy' }],
        attendees: [{ 'Full name': FULL_NAME }],
      },
    });

    return checkout;
  }

  async function addReport(email: string) {
    const issue = await prisma.issue.create({
      data: {
        organizationId,
        eventId,
        reference: `LF-${randomUUID().slice(0, 6).toUpperCase()}`,
        kind: 'LOST_ITEM',
        source: 'PUBLIC',
        summary: `${FIRST_NAME} lost a blue coat`,
        details: `Call me on ${PHONE} or email ${email}`,
        item: 'Blue wool coat',
        location: 'Near the bar',
        happenedWhen: 'Around 9pm',
        reporterName: FULL_NAME,
        reporterEmail: email,
        reporterPhone: PHONE,
      },
    });

    await prisma.issueMessage.create({
      data: {
        organizationId,
        eventId,
        issueId: issue.id,
        authorType: 'REPORTER',
        authorName: FULL_NAME,
        body: 'It has a railcard tucked in the lining',
      },
    });

    // The team's own note, about this person. Theirs to keep, but not with the name in it.
    await prisma.issueMessage.create({
      data: {
        organizationId,
        eventId,
        issueId: issue.id,
        authorType: 'STAFF',
        authorName: 'Morgan Manager',
        body: `Probably ${FULL_NAME}'s coat, in the office. Do not promise yet`,
        isInternal: true,
      },
    });

    return issue;
  }

  /**
   * Every row of the ten tables doc 20 named, as one string. A whole-table read, so adding a table
   * that holds a buyer's words and forgetting to erase it fails here rather than shipping.
   */
  async function everything(): Promise<string> {
    const rows = await Promise.all([
      prisma.order.findMany(),
      prisma.orderItem.findMany(),
      prisma.orderAnswer.findMany(),
      prisma.issuedTicket.findMany(),
      prisma.orderEvent.findMany(),
      prisma.checkout.findMany(),
      prisma.checkoutItem.findMany(),
      prisma.issue.findMany(),
      prisma.issueMessage.findMany(),
      prisma.user.findMany(),
    ]);

    return JSON.stringify(rows);
  }

  async function codeFor(email: string): Promise<string> {
    emails.reset();
    await handler.handle({ email, purpose: 'erasure' });

    return codeSentTo(email);
  }

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);

    handler = new BuyerDataEmailHandler(
      NO_REGISTRY,
      app.get(TicketLookupsRepository, { strict: false }),
      app.get(BuyerDataRepository, { strict: false }),
      emails.sender,
      app.get(EnvService, { strict: false }),
      app.get(Clock, { strict: false }),
    );

    const owner = await createAccount(app);

    ({ id: organizationId } = await createOrganization(app, owner));
    await connectPayouts(app, organizationId);

    const created = await http()
      .post(`/v1/organizations/${organizationId}/events`)
      .set('Cookie', owner.cookie)
      .set('Origin', 'http://localhost:3001')
      .send(
        eventPayload({
          name: 'Right To Be Forgotten Festival',
          description: '',
          refundPolicy: 'UP_TO_7_DAYS',
        }),
      )
      .expect(201);

    eventId = (created.body as { id: string }).id;
  });

  beforeEach(() => {
    emails.reset();
  });

  afterAll(async () => {
    await app.close();
  });

  /**
   * The guardrail doc 20 asked for: erase a buyer, then prove their address and their name are in
   * no row of any table that held them. It can't drift the way a hand-kept list would.
   */
  it('leaves the address and the name in no row anywhere', async () => {
    const email = address();

    await addOrder(email);
    await addCheckout(email);
    await addReport(email);

    const before = await everything();

    expect(before).toContain(email);
    expect(before).toContain(FULL_NAME);

    const result = erasureResultSchema.parse(
      (await erase(email, await codeFor(email)).expect(200)).body,
    );

    expect(result).toMatchObject({
      orders: 1,
      tickets: 1,
      answers: 1,
      checkouts: 1,
      reports: 1,
      account: 'none',
    });

    const after = await everything();

    expect(after).not.toContain(email);
    expect(after).not.toContain(FULL_NAME);
    expect(after).not.toContain(FIRST_NAME);
    expect(after).not.toContain(LAST_NAME);
    expect(after).not.toContain(PHONE);
    expect(after).not.toContain('12 Fathomwell Lane');
    expect(after).not.toContain('ZQ1 9XV');
    expect(after).not.toContain('Ramp at the rear gate, no steps');
    expect(after).not.toContain('Severe sesame allergy');
    expect(after).not.toContain('192.0.2.251');
  });

  /** Doc 09: pseudonymise the person, keep what the money needs to stay explainable. */
  it('keeps the order, its totals and its payment', async () => {
    const email = address();
    const order = await addOrder(email);

    await erase(email, await codeFor(email)).expect(200);

    const erased = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });

    expect(erased).toMatchObject({
      code: order.code,
      status: 'PAID',
      totalMinor: 2680,
      vatMinor: 30,
      platformFeeMinor: 134,
      currency: 'GBP',
      paymentReference: order.paymentReference,
    });
    expect(erased.paidAt).toEqual(order.paidAt);
    expect(erased.email).toMatch(/^erased-[0-9a-f]+@erased\.invalid$/);

    // The ticket is still a ticket, and still admits whoever holds it.
    const ticket = await prisma.issuedTicket.findFirstOrThrow({ where: { orderId: order.id } });

    expect(ticket).toMatchObject({ status: 'VALID', attendeeName: '', attendeeEmail: '' });
  });

  /** So the same person's orders still read as one person in an organiser's finance report. */
  it('gives one person one pseudonym, and another person a different one', async () => {
    const email = address();
    const other = address();
    const first = await addOrder(email);
    const second = await addOrder(email);
    const theirs = await addOrder(other);

    await erase(email, await codeFor(email)).expect(200);
    await erase(other, await codeFor(other)).expect(200);

    const [one, two, three] = await Promise.all([
      prisma.order.findUniqueOrThrow({ where: { id: first.id } }),
      prisma.order.findUniqueOrThrow({ where: { id: second.id } }),
      prisma.order.findUniqueOrThrow({ where: { id: theirs.id } }),
    ]);

    expect(one.email).toBe(two.email);
    expect(one.email).not.toBe(three.email);
  });

  /** The organiser's record of a lost coat survives. Only the person is taken out of it. */
  it('keeps a report readable, without the reporter in it', async () => {
    const email = address();

    await addReport(email);
    await erase(email, await codeFor(email)).expect(200);

    const issue = await prisma.issue.findFirstOrThrow({
      where: { reporterEmail: { startsWith: 'erased-' } },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });

    expect(issue.item).toBe('Blue wool coat');
    expect(issue.location).toBe('Near the bar');
    expect(issue.summary).toBe('Erased lost a blue coat');
    expect(issue.messages[0]?.body).toBe('It has a railcard tucked in the lining');
    expect(issue.messages[1]?.body).toBe(
      "Probably Erased's coat, in the office. Do not promise yet",
    );
    // The reporter's link is signed with this, so the one they were emailed stops working.
    expect(issue.linkVersion).toBe(2);
  });

  it('erases a long history in one request', async () => {
    const email = address();
    const orders = await Promise.all(Array.from({ length: 20 }, () => addOrder(email)));

    // A long-standing buyer's resends, each naming them, and some the team's own that don't. Too
    // few to time out here, where a write takes well under a millisecond; the deployed database is
    // a network hop away, where a write per entry would run past the transaction's time limit.
    await prisma.orderEvent.createMany({
      data: orders.flatMap(({ id }) =>
        Array.from({ length: 100 }, (_, index) => ({
          organizationId,
          orderId: id,
          type: 'TICKETS_EMAILED',
          actorName: index % 3 === 0 ? 'Box office' : FULL_NAME,
          data: { to: email, note: `Rang ${PHONE} first` },
          occurredAt: new Date(),
        })),
      ),
    });

    const result = erasureResultSchema.parse(
      (await erase(email, await codeFor(email)).expect(200)).body,
    );

    expect(result.orders).toBe(20);

    const timeline = JSON.stringify(
      await prisma.orderEvent.findMany({
        where: { orderId: { in: orders.map(({ id }) => id) } },
        select: { actorName: true, data: true },
      }),
    );

    expect(timeline).not.toContain(email);
    expect(timeline).not.toContain(FIRST_NAME);
    expect(timeline).not.toContain(PHONE);
    expect(timeline).toContain('Box office');
  });

  it('says on the order why the name changed', async () => {
    const email = address();
    const order = await addOrder(email);

    await erase(email, await codeFor(email)).expect(200);

    const types = (
      await prisma.orderEvent.findMany({
        where: { orderId: order.id },
        orderBy: { occurredAt: 'asc' },
      })
    ).map(({ type }) => type);

    expect(types).toContain('BUYER_DATA_ERASED');
  });

  it('leaves everybody else alone', async () => {
    const email = address();
    const stranger = address();

    await addOrder(email);

    const theirs = await addOrder(stranger);
    const theirReport = await addReport(stranger);

    await erase(email, await codeFor(email)).expect(200);

    const untouched = await prisma.order.findUniqueOrThrow({ where: { id: theirs.id } });

    expect(untouched.email).toBe(stranger);
    expect(untouched.firstName).toBe(FIRST_NAME);
    expect(
      (await prisma.issue.findUniqueOrThrow({ where: { id: theirReport.id } })).reporterEmail,
    ).toBe(stranger);
  });

  /**
   * The reason erasure has a purpose of its own. A code someone was talked into asking for so they
   * could "download a copy" must not be spendable on the half that cannot be undone.
   */
  it('refuses a code emailed for the export, and the other way round', async () => {
    const email = address();

    await addOrder(email);
    await handler.handle({ email, purpose: 'access' });

    const exportCode = codeSentTo(email);

    await erase(email, exportCode).expect(422);

    const erasureCode = await codeFor(email);

    await http().post('/v1/buyer-data/export').send({ email, code: erasureCode }).expect(422);
    await erase(email, erasureCode).expect(200);
  });

  it('works once', async () => {
    const email = address();

    await addOrder(email);

    const code = await codeFor(email);

    await erase(email, code).expect(200);
    await erase(email, code).expect(422);
  });

  it('refuses an address with no code at all', async () => {
    await erase(address(), 'ABC234').expect(422);
  });

  it('asks for a different code for each purpose', async () => {
    const email = address();

    await addOrder(email);
    await ask(email, 'access').expect(202);
    await ask(email, 'erasure').expect(202);

    await handler.handle({ email, purpose: 'access' });

    const accessCode = codeSentTo(email);

    emails.reset();
    await handler.handle({ email, purpose: 'erasure' });

    expect(codeSentTo(email)).not.toBe(accessCode);
  });

  describe('a sign-in account', () => {
    /** A buyer who made an account to find their tickets more easily. */
    it("goes with the data when it belongs to nobody's team", async () => {
      const email = address();

      await addOrder(email);
      await prisma.user.create({ data: { name: FULL_NAME, email } });

      const result = erasureResultSchema.parse(
        (await erase(email, await codeFor(email)).expect(200)).body,
      );

      expect(result.account).toBe('removed');
      expect(await prisma.user.findUnique({ where: { email } })).toBeNull();
    });

    /** An organiser's account is how they run their events, so it is left and the page says so. */
    it('stays when it runs an organisation', async () => {
      const owner = await createAccount(app);

      await createOrganization(app, owner);
      await addOrder(owner.email);

      const result = erasureResultSchema.parse(
        (await erase(owner.email, await codeFor(owner.email)).expect(200)).body,
      );

      expect(result.account).toBe('kept');
      expect(await prisma.user.findUnique({ where: { email: owner.email } })).not.toBeNull();
    });
  });
});
