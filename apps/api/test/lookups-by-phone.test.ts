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
import { familyBooking } from './support/family-bookings.js';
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
    phoneSale.sms.refused.add(e164(phone));
    await handlers.tickets.handle({ phone: e164(phone) });
    expect(textedTo(phone)).toEqual([]);

    // A kept code would hold the next ask for a minute. Asked again rather than counting the
    // table's rows, which other files write to as they run beside this one (family codes too).
    phoneSale.sms.refused.delete(e164(phone));
    await handlers.tickets.handle({ phone: e164(phone) });

    expect(codeIn(phone)).toMatch(/^\d{6}$/);
  });

  // Decision 804: a text that timed out may have reached the phone, so its retry sends no second.
  it('keeps a code whose text timed out, so the job retrying it texts nothing new', async () => {
    const phone = nextNumber();

    await paidByPhone(phone);
    phoneSale.sms.send.mockRejectedValueOnce(
      Object.assign(new Error('The gateway took too long'), { name: 'TimeoutError' }),
    );

    await expect(handlers.tickets.handle({ phone: e164(phone) })).rejects.toThrow(/too long/);
    await handlers.tickets.handle({ phone: e164(phone) });

    expect(textedTo(phone)).toEqual([]);
    expect(phoneSale.sms.send).toHaveBeenCalledTimes(1);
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

// Decision 805: a complaint's phone was typed by whoever filed it, so it is no key to their record.
describe('My data by phone, and complaints', () => {
  it('leaves a complaint someone else filed that only names the number', async () => {
    const phone = nextNumber();

    await paidByPhone(phone);

    const createdAt = new Date();
    const complaint = await phoneSale.prisma.complaint.create({
      data: {
        reference: `CMP-${phone.slice(-6).replaceAll(/[01]/g, '2')}`,
        name: 'Someone Else',
        email: 'someone@example.com',
        phone: e164(phone),
        category: 'REFUND',
        message: `Please call ${e164(phone)}.`,
        createdAt,
        dueAt: new Date(createdAt.getTime() + 15 * 86_400_000),
      },
    });

    await http()
      .post('/v1/buyer-data')
      .send({ phone, country: 'NP', purpose: 'erasure' })
      .expect(202);
    await handlers.buyerData.handle(await queued(BUYER_DATA_REQUESTED_TOPIC));
    await http()
      .post('/v1/buyer-data/erasure')
      .send({ phone, country: 'NP', code: codeIn(phone) })
      .expect(200);

    expect(
      await phoneSale.prisma.complaint.findUniqueOrThrow({ where: { id: complaint.id } }),
    ).toMatchObject({ name: 'Someone Else', email: 'someone@example.com', phone: e164(phone) });
  });
});

// Decision 801: a palace family's booking is theirs to download and erase, by a number they
// proved with the quote's code. A number the venue only typed reaches nothing.
describe('My data by phone, for a palace family', () => {
  const ask = (phone: string, purpose: 'access' | 'erasure') =>
    http().post('/v1/buyer-data').send({ phone, country: 'NP', purpose });

  async function codeFor(phone: string, purpose: 'access' | 'erasure') {
    await ask(phone, purpose).expect(202);
    await handlers.buyerData.handle(await queued(BUYER_DATA_REQUESTED_TOPIC));

    return codeIn(phone);
  }

  const bookingFor = (phone: string, isProved: boolean) =>
    familyBooking(phoneSale.prisma, {
      organizationId: phoneSale.sale.organizationId,
      phone: e164(phone),
      isProved,
    });

  it('downloads the bookings the number was proved on, with their payments', async () => {
    const phone = nextNumber();
    const proved = await bookingFor(phone, true);

    await bookingFor(phone, false);

    const code = await codeFor(phone, 'access');
    const data = buyerDataExportSchema.parse(
      (await http().post('/v1/buyer-data/export').send({ phone, country: 'NP', code }).expect(200))
        .body,
    );

    expect(data.bookings).toHaveLength(1);
    expect(data.bookings[0]).toMatchObject({
      familyName: proved.familyName,
      phone: e164(phone),
      payments: [{ payer: 'Ram Shrestha', amountMinor: 5_000_000, currency: 'NPR' }],
    });
  });

  it('erases the family from a proved booking, keeping its money and its receipts', async () => {
    const phone = nextNumber();
    const proved = await bookingFor(phone, true);
    const typed = await bookingFor(phone, false);
    const code = await codeFor(phone, 'erasure');
    const result = erasureResultSchema.parse(
      (await http().post('/v1/buyer-data/erasure').send({ phone, country: 'NP', code }).expect(200))
        .body,
    );

    expect(result.bookings).toBe(1);

    const { prisma } = phoneSale;
    const erased = await prisma.booking.findUniqueOrThrow({
      where: { id: proved.id },
      include: { payments: true, receipts: true },
    });

    expect(erased).toMatchObject({ familyPhone: null, phoneVerifiedAt: null });
    expect(erased.familyName).not.toMatch(/Shrestha/);
    expect(erased.notes).not.toMatch(/Shrestha/);
    // The money is the venue's record and its receipt the tax record: both stay whole.
    expect(erased.payments[0]).toMatchObject({ amountMinor: 5_000_000, payer: 'Ram Shrestha' });
    expect(erased.receipts[0]?.facts).toMatchObject({ receivedFrom: 'Ram Shrestha' });
    expect(await prisma.booking.findUniqueOrThrow({ where: { id: typed.id } })).toMatchObject({
      familyName: 'Shrestha family',
      familyPhone: e164(phone),
    });
  });
});
