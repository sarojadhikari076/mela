import {
  buyerDataExportSchema,
  erasureResultSchema,
  problemSchema,
  ticketLookupResultSchema,
} from '@mela/contracts';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { EnvService } from '#core/config/env.service.js';

import { BUYER_DATA_REQUESTED_TOPIC } from '../src/modules/privacy/domain/privacy-topics.js';
import { TICKET_LOOKUP_REQUESTED_TOPIC } from '../src/modules/ticketing/application/ticket-lookup.service.js';

import { fakeEmails } from './support/emails.js';
import { lookupCodeHandlers } from './support/handlers.js';
import { phoneSaleSteps, startPhoneSale, type PhoneSale } from './support/phone-sale.js';

/**
 * Decision 455: Find my tickets and My data take a mobile as well as an email. The code goes by
 * SMS, and only a number proved at checkout is a key: an order whose number was merely typed is
 * never found, exported or erased by it, and a number that opens nothing is never texted.
 */
let phoneSale: PhoneSale;
let handlers: ReturnType<typeof lookupCodeHandlers>;

const emails = fakeEmails();
const { http, saveDetails, newCheckout, proved, pay, nextNumber, e164, paidByPhone } =
  phoneSaleSteps(() => phoneSale);

/** A paid order whose buyer typed `phone` beside an email and never proved it. */
async function paidWithTypedNumber(phone: string) {
  const checkout = await newCheckout();

  await saveDetails(checkout, { phone, phoneChannel: null, email: 'typed@example.com' }).expect(
    200,
  );

  return pay(checkout);
}

/** What the API queued for the worker on that topic, most recent first. */
async function queued(topic: string) {
  return (
    await phoneSale.prisma.outboxEvent.findFirstOrThrow({
      where: { topic },
      orderBy: { id: 'desc' },
    })
  ).payload;
}

const textedTo = (phone: string) => phoneSale.sms.sent.filter(({ to }) => to === e164(phone));
const codeIn = (phone: string) => /^(\d{6}) /.exec(textedTo(phone).at(-1)?.text ?? '')?.[1] ?? '';

beforeAll(async () => {
  phoneSale = await startPhoneSale();
  handlers = lookupCodeHandlers(phoneSale.app, emails.sender, phoneSale.sms.sender);
});

beforeEach(() => {
  phoneSale.sms.reset();
  emails.reset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await phoneSale.app.close();
});

describe('Find my tickets by phone', () => {
  const ask = (phone: string, country = 'NP') =>
    http().post('/v1/ticket-lookups').send({ phone, country });
  const verify = (phone: string, code: string) =>
    http().post('/v1/ticket-lookups/verify').send({ phone, country: 'NP', code });

  it('texts a six-digit code, and opens only the orders the number was proved on', async () => {
    const phone = nextNumber();
    const proved = await paidByPhone(phone);
    const typed = await paidWithTypedNumber(phone);

    await ask(phone).expect(202);

    const payload = await queued(TICKET_LOOKUP_REQUESTED_TOPIC);

    expect(payload).toEqual({ phone: e164(phone), language: 'en' });
    await handlers.tickets.handle(payload);
    expect(textedTo(phone).at(-1)?.text).toMatch(/^\d{6} is your Mela code to find your tickets/);

    const { orders } = ticketLookupResultSchema.parse(
      (await verify(phone, codeIn(phone)).expect(200)).body,
    );

    expect(orders.map(({ code }) => code)).toEqual([proved.code]);
    expect(JSON.stringify(orders)).not.toContain(typed.code);
  });

  it('texts nothing to a number that was only typed, or never used', async () => {
    const typed = nextNumber();

    await paidWithTypedNumber(typed);
    phoneSale.sms.reset();
    await handlers.tickets.handle({ phone: e164(typed) });
    await handlers.tickets.handle({ phone: e164(nextNumber()) });

    expect(phoneSale.sms.sent).toHaveLength(0);
  });

  it('answers the same whether or not the number has orders', async () => {
    const known = nextNumber();

    await paidByPhone(known);

    const [first, second] = await Promise.all([ask(known), ask(nextNumber())]);

    expect(first.status).toBe(202);
    expect(second.status).toBe(202);
    expect(first.body).toEqual(second.body);
  });

  it('refuses a number Mela does not text, and one no gateway here texts', async () => {
    expect(problemSchema.parse((await ask('01 4412345').expect(422)).body).code).toBe(
      'PHONE_NOT_TEXTABLE',
    );

    phoneSale.sms.offline.add('NP');

    expect(problemSchema.parse((await ask(nextNumber()).expect(503)).body).code).toBe(
      'SMS_UNAVAILABLE',
    );
  });

  it("stops at Mela's daily ceiling on codes, as checkout's do", async () => {
    const phone = nextNumber();

    await paidByPhone(phone);

    const env = phoneSale.app.get(EnvService);
    const get = env.get.bind(env);

    vi.spyOn(env, 'get').mockImplementation((key: Parameters<typeof get>[0]) =>
      key === 'SMS_DAILY_LIMIT' ? 0 : get(key),
    );
    await handlers.tickets.handle({ phone: e164(phone) });

    expect(phoneSale.sms.sent).toHaveLength(0);
  });

  it('keeps no code it could not text, so asking again tries again', async () => {
    const phone = nextNumber();

    await paidByPhone(phone);

    const before = await phoneSale.prisma.ticketLookup.count();

    phoneSale.sms.refused.add(e164(phone));
    await handlers.tickets.handle({ phone: e164(phone) });

    expect(await phoneSale.prisma.ticketLookup.count()).toBe(before);
  });

  it('stores neither the number nor the code', async () => {
    const phone = nextNumber();

    await paidByPhone(phone);
    await handlers.tickets.handle({ phone: e164(phone) });

    const rows = JSON.stringify(await phoneSale.prisma.ticketLookup.findMany());

    expect(rows).not.toContain(phone);
    expect(rows).not.toContain(codeIn(phone));
  });
});

describe('My data by phone', () => {
  const ask = (phone: string, purpose: 'access' | 'erasure') =>
    http().post('/v1/buyer-data').send({ phone, country: 'NP', purpose });

  async function codeFor(phone: string, purpose: 'access' | 'erasure') {
    await ask(phone, purpose).expect(202);
    await handlers.buyerData.handle(await queued(BUYER_DATA_REQUESTED_TOPIC));

    return codeIn(phone);
  }

  it('downloads only what the number was proved on, saying which number asked', async () => {
    const phone = nextNumber();
    const proved = await paidByPhone(phone);

    await paidWithTypedNumber(phone);

    const code = await codeFor(phone, 'access');

    expect(textedTo(phone).at(-1)?.text).toMatch(/to download your data/);

    const data = buyerDataExportSchema.parse(
      (await http().post('/v1/buyer-data/export').send({ phone, country: 'NP', code }).expect(200))
        .body,
    );

    expect(data).toMatchObject({ email: null, phone: e164(phone), account: null, reports: [] });
    expect(data.orders.map(({ code: orderCode }) => orderCode)).toEqual([proved.code]);
  });

  it('erases what the number was proved on, the email beside it too, and nothing else', async () => {
    const phone = nextNumber();
    const checkout = await newCheckout();

    await proved(checkout, phone);
    await saveDetails(checkout, { phone, phoneChannel: 'SMS', email: 'both@example.com' }).expect(
      200,
    );
    await pay(checkout);

    const typed = await paidWithTypedNumber(phone);
    const code = await codeFor(phone, 'erasure');

    expect(textedTo(phone).at(-1)?.text).toMatch(/DELETE your data/);

    const result = erasureResultSchema.parse(
      (await http().post('/v1/buyer-data/erasure').send({ phone, country: 'NP', code }).expect(200))
        .body,
    );

    expect(result).toMatchObject({ orders: 1, reports: 0, account: 'none' });

    const erased = await phoneSale.prisma.order.findFirstOrThrow({
      where: { checkoutId: checkout.id },
    });

    expect(erased).toMatchObject({ firstName: 'Erased', phone: '', phoneVerifiedAt: null });
    expect(erased.email).toMatch(/^erased-[0-9a-f]{12}@erased\.invalid$/);
    expect(erased.totalMinor).toBeGreaterThan(0);
    expect(
      await phoneSale.prisma.order.findUniqueOrThrow({ where: { id: typed.id } }),
    ).toMatchObject({ email: 'typed@example.com', phone: e164(phone) });
  });
});
