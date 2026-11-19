import { randomUUID } from 'node:crypto';

import { ticketLookupResultSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { withSendScope } from '#core/email/send-scope.js';
import { Clock } from '#core/time/clock.js';

import { signOrder } from '../src/modules/orders/index.js';
import type { TicketLookupCodeHandler } from '../src/modules/ticketing/application/ticket-lookup-code.handler.js';
import { TICKET_LOOKUP_REQUESTED_TOPIC } from '../src/modules/ticketing/application/ticket-lookup.service.js';

import { connectPayouts, createAccount, createOrganization } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { lookupCodeHandlers } from './support/handlers.js';
import { eventPayload } from './support/payloads.js';

describe('find my tickets', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let handler: TicketLookupCodeHandler;
  let secret: string;
  let eventId: string;
  let organizationId: string;
  const emails = fakeEmails();
  const { send } = emails;

  const http = () => request(app.getHttpServer());
  const ask = (email: string) => http().post('/v1/ticket-lookups').send({ email });
  const verify = (email: string, code: string) =>
    http().post('/v1/ticket-lookups/verify').send({ email, code });
  const codeSentTo = (to: string) =>
    send.mock.calls.findLast(([email]) => email.to === to)?.[0].subject.slice(0, 6) ?? '';

  async function addOrder(email: string, status: 'PAID' | 'CANCELLED' = 'PAID') {
    const code = `ML-${randomUUID().slice(0, 6).toUpperCase()}`;

    return prisma.order.create({
      data: {
        organizationId,
        eventId,
        checkoutId: randomUUID(),
        code,
        status,
        firstName: 'Ada',
        lastName: 'Byron',
        email,
        subtotalMinor: 0,
        discountMinor: 0,
        buyerFeeMinor: 0,
        vatMinor: 0,
        totalMinor: 0,
        platformFeeMinor: 0,
        currency: 'GBP',
        feeMode: 'PASS_ON',
        vatRateBp: 0,
        pricingVersion: 1,
        paidAt: new Date(),
      },
    });
  }

  const address = () => `lookup-${randomUUID().slice(0, 8)}@example.com`;

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);
    secret = app.get(EnvService, { strict: false }).get('TICKET_SIGNING_SECRET');
    handler = lookupCodeHandlers(app, emails.sender).tickets;

    const owner = await createAccount(app);

    ({ id: organizationId } = await createOrganization(app, owner));
    await connectPayouts(app, organizationId);

    const created = await http()
      .post(`/v1/organizations/${organizationId}/events`)
      .set('Cookie', owner.cookie)
      .set('Origin', 'http://localhost:3001')
      .send(
        eventPayload({ name: 'Lookup Festival', description: '', refundPolicy: 'UP_TO_7_DAYS' }),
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

  it('answers the same for any address, and keeps no code in the outbox', async () => {
    const email = address();

    await addOrder(email);

    const known = await ask(email).expect(202);
    const unknown = await ask(address()).expect(202);

    expect(known.body).toEqual(unknown.body);
    expect(send).not.toHaveBeenCalled();

    const event = await prisma.outboxEvent.findFirstOrThrow({
      where: { topic: TICKET_LOOKUP_REQUESTED_TOPIC },
      orderBy: { id: 'desc' },
    });

    // The address and the page's language, and never a code.
    expect(event.payload).toEqual({ email: expect.any(String) as string, language: 'en' });
  });

  it('sends the code in the language of the page it was asked from', async () => {
    const email = address();

    await addOrder(email);
    await http().post('/v1/ticket-lookups').send({ email, language: 'ne' }).expect(202);

    const event = await prisma.outboxEvent.findFirstOrThrow({
      where: { topic: TICKET_LOOKUP_REQUESTED_TOPIC },
      orderBy: { id: 'desc' },
    });

    await handler.handle(event.payload);

    expect(send.mock.calls[0]?.[0].subject).toMatch(/^[A-Z0-9]+ तपाईंको मेला कोड हो$/);
  });

  it('emails a code to a buyer, and nothing to anyone else', async () => {
    const email = address();

    await addOrder(email);
    await handler.handle({ email });
    await handler.handle({ email: address() });

    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]?.[0].to).toBe(email);
  });

  it('opens every order for that address, and only that address, with working tokens', async () => {
    const email = address();
    const first = await addOrder(email);
    const cancelled = await addOrder(email, 'CANCELLED');
    const other = await addOrder(address());

    await handler.handle({ email });

    const { orders } = ticketLookupResultSchema.parse(
      (await verify(email, codeSentTo(email)).expect(200)).body,
    );

    expect(orders.map(({ code }) => code).sort()).toEqual([first.code, cancelled.code].sort());
    expect(orders[0]).toMatchObject({
      eventName: 'Lookup Festival',
      startsAt: '2030-07-02T15:00:00.000Z',
    });
    expect(orders.find(({ code }) => code === first.code)?.token).toBe(signOrder(first.id, secret));
    expect(JSON.stringify(orders)).not.toContain(other.code);
  });

  it('works once', async () => {
    const email = address();

    await addOrder(email);
    await handler.handle({ email });

    const code = codeSentTo(email);

    await verify(email, code).expect(200);
    await verify(email, code).expect(422);
  });

  it('accepts a code in lower case with spaces', async () => {
    const email = address();

    await addOrder(email);
    await handler.handle({ email });
    await verify(email, ` ${codeSentTo(email).toLowerCase()} `).expect(200);
  });

  it('stops after five wrong guesses, even for the right code', async () => {
    const email = address();

    await addOrder(email);
    await handler.handle({ email });

    const code = codeSentTo(email);
    const wrong = code === 'AAAAAA' ? 'BBBBBB' : 'AAAAAA';

    for (let guess = 0; guess < 5; guess += 1) {
      await verify(email, wrong).expect(422);
    }

    await verify(email, code).expect(422);
  });

  /**
   * `spendAttempt` counts **before** the code is compared, and its comment says that is so
   * parallel guesses cannot share one attempt. This is the parallel half: counting after comparing
   * would let a script fire fifty guesses at once and spend one attempt, which is the whole of the
   * lockout gone.
   */
  it('spends one attempt per guess even when they arrive at once', async () => {
    const email = address();

    await addOrder(email);
    await handler.handle({ email });

    const code = codeSentTo(email);
    const wrong = code === 'AAAAAA' ? 'BBBBBB' : 'AAAAAA';

    // Six at once against a limit of five. If attempts were counted after comparing, every one
    // of these would read the same count and the right code would still work afterwards.
    await Promise.all(Array.from({ length: 6 }, () => verify(email, wrong)));

    await verify(email, code).expect(422);
  });

  it('refuses an expired code, and one sent to someone else', async () => {
    const email = address();
    const other = address();

    await addOrder(email);
    await addOrder(other);
    await handler.handle({ email });
    await handler.handle({ email: other });
    await verify(other, codeSentTo(email)).expect(422);

    await prisma.ticketLookup.updateMany({ data: { expiresAt: new Date(0) } });
    await verify(email, codeSentTo(email)).expect(422);
  });

  it('sends one email a minute, and a failed send can be retried', async () => {
    const email = address();

    await addOrder(email);
    send.mockRejectedValueOnce(new Error('Mail is down'));
    await expect(handler.handle({ email })).rejects.toThrow('Mail is down');
    await handler.handle({ email });
    await handler.handle({ email });

    expect(send).toHaveBeenCalledTimes(2);
  });

  // Decision 814: a retry makes a new code, so its email has a key of its own, and the attempts of
  // one job are one request to the address's allowance.
  it("names a code's email by its code, and counts a job's retries once", async () => {
    const email = address();
    const job = (to: string) =>
      withSendScope(`lookup-${to}/0`, () => handler.handle({ email: to }));

    await addOrder(email);
    send.mockRejectedValueOnce(new Error('Mail is down'));
    await expect(job(email)).rejects.toThrow('Mail is down');
    await job(email);

    const [first, second] = send.mock.calls
      .filter(([sent]) => sent.to === email)
      .map(([sent]) => sent.idempotencyKey);

    expect(first).toBeDefined();
    expect(second).toBeDefined();
    expect(second).not.toBe(first);

    const other = address();

    await addOrder(other);

    for (let attempt = 0; attempt < 6; attempt += 1) {
      send.mockRejectedValueOnce(new Error('Mail is down'));
      await expect(job(other)).rejects.toThrow('Mail is down');
    }

    await job(other);
    expect(send.mock.calls.filter(([sent]) => sent.to === other)).toHaveLength(7);
  });

  // Decision 803: a started checkout makes an address known, so codes to it are capped too.
  it('emails one address at most five codes an hour, however often it is asked', async () => {
    const email = address();

    await addOrder(email);

    const start = Date.now();
    const clock = vi.spyOn(app.get(Clock), 'now');

    for (let index = 0; index < 7; index += 1) {
      // Each ask a minute after the last, which the one-a-minute rule allows.
      clock.mockReturnValue(new Date(start + index * 61_000));
      await handler.handle({ email });
    }

    clock.mockRestore();
    expect(send.mock.calls.filter(([sent]) => sent.to === email)).toHaveLength(5);
  });

  it('stores neither the address nor the code', async () => {
    const email = address();

    await addOrder(email);
    await handler.handle({ email });

    const rows = await prisma.ticketLookup.findMany();

    expect(JSON.stringify(rows)).not.toContain(email);
    expect(JSON.stringify(rows)).not.toContain(codeSentTo(email));
  });
});
