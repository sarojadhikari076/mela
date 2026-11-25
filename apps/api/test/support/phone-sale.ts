import { randomInt, randomUUID } from 'node:crypto';

import { createdCheckoutSchema, type CreatedCheckout, type SmsCountry } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import { PrismaService } from '#core/database/prisma.service.js';

import { createHttpApp } from './create-http-app.js';
import { FakeKhalti } from './fake-khalti.js';
import { fakeSms, type FakeSms } from './fake-sms.js';
import { buyerPayload, ticketTypePayload } from './payloads.js';
import { rupeeSale, type RupeeSale } from './rupees.js';

/** A rupee event a buyer can pay to get their tickets on by SMS, with the gateways faked (453). */
export type PhoneSale = {
  app: INestApplication<App>;
  prisma: PrismaService;
  sms: FakeSms;
  khalti: FakeKhalti;
  sale: RupeeSale;
  /** A free ticket on the same event, whose orders are email only (decision 453). */
  freeTicketId: string;
};

export async function startPhoneSale(): Promise<PhoneSale> {
  const sms = fakeSms();
  const khalti = new FakeKhalti();
  const app = await createHttpApp(undefined, undefined, { khalti, sms: sms.sender });
  const sale = await rupeeSale(app);
  const category = await sale
    .asOwner('post', `/events/${sale.event.id}/ticket-categories`)
    .send({ name: 'Free', description: '' })
    .expect(201);
  const free = await sale
    .asOwner('post', `/events/${sale.event.id}/ticket-types`)
    .send(
      ticketTypePayload((category.body as { id: string }).id, {
        name: 'Free entry',
        kind: 'FREE',
        priceMinor: 0,
        currency: 'NPR',
      }),
    )
    .expect(201);

  return {
    app,
    prisma: app.get(PrismaService),
    sms,
    khalti,
    sale,
    freeTicketId: (free.body as { id: string }).id,
  };
}

/**
 * The steps a buyer and an organiser take, bound to a sale that a file's `beforeAll` makes later,
 * so a test file can name them at the top and call them inside its tests.
 */
export function phoneSaleSteps(current: () => PhoneSale) {
  const http = () => request(current().app.getHttpServer());
  const withToken = (call: request.Test, { token }: CreatedCheckout) =>
    call.set('x-checkout-token', token);
  // Redis and the database are shared by every file in a run, and a number may have five codes an
  // hour, so each file's numbers start somewhere of their own: one of 100,000 runs of a hundred,
  // where 900 had two of a dozen files meet about one run in ten (25 Nov, one-connection gate).
  const base = randomInt(0, 99_999) * 100;
  let numbers = 0;

  const askCode = (checkout: CreatedCheckout, phone: string, country: SmsCountry = 'NP') =>
    withToken(http().post(`/v1/checkouts/${checkout.id}/phone-code`), checkout).send({
      phone,
      country,
      channel: 'SMS',
    });
  const verify = (checkout: CreatedCheckout, code: string) =>
    withToken(http().post(`/v1/checkouts/${checkout.id}/phone-code/verify`), checkout).send({
      code,
    });
  const saveDetails = (checkout: CreatedCheckout, change: Record<string, unknown>) =>
    withToken(http().patch(`/v1/checkouts/${checkout.id}`), checkout).send(
      buyerPayload({ country: 'NP', postcode: '', phoneCountry: 'NP', ...change }),
    );
  const startPayment = (checkout: CreatedCheckout) =>
    withToken(http().post(`/v1/checkouts/${checkout.id}/payment`), checkout);

  /** A checkout for one ticket, or for one of `ticketTypeId`, such as a free one. */
  async function newCheckout(ticketTypeId = current().sale.ticketId): Promise<CreatedCheckout> {
    const created = await http()
      .post('/v1/checkouts')
      .send({
        eventSlug: current().sale.event.slug,
        clientKey: randomUUID(),
        deviceKey: randomUUID(),
        lines: [{ ticketTypeId, quantity: 1, choiceIds: [] }],
      })
      .expect(201);

    return createdCheckoutSchema.parse(created.body);
  }

  async function proved(checkout: CreatedCheckout, phone: string, country: SmsCountry = 'NP') {
    await askCode(checkout, phone, country).expect(200);
    await verify(checkout, current().sms.codeFor(phone, country) ?? '').expect(200);
  }

  /** Pays a checkout with Khalti's stand-in, and returns the order it became. */
  async function pay(checkout: CreatedCheckout) {
    const { khalti, prisma } = current();

    await startPayment(checkout).expect(200);
    khalti.pay(khalti.latestFor(checkout.id)?.[0] ?? '');
    await withToken(http().post(`/v1/checkouts/${checkout.id}/payment/confirm`), checkout).expect(
      200,
    );

    return prisma.order.findFirstOrThrow({ where: { checkoutId: checkout.id } });
  }

  /** A paid order from a buyer who proved `phone` and gave no email. */
  async function paidByPhone(phone: string, country: SmsCountry = 'NP') {
    const checkout = await newCheckout();

    await proved(checkout, phone, country);
    await saveDetails(checkout, {
      phone,
      phoneCountry: country,
      phoneChannel: 'SMS',
      email: '',
    }).expect(200);

    const order = await pay(checkout);

    current().sms.reset();

    return order;
  }

  /** A paid order placed with this address, its number left unproved, as `change` details it. */
  async function paidWithEmail(email: string, change: Record<string, unknown> = {}) {
    const checkout = await newCheckout();

    await saveDetails(checkout, {
      phone: `980${String(base + (numbers += 1)).padStart(7, '0')}`,
      phoneChannel: null,
      email,
      ...change,
    }).expect(200);

    return pay(checkout);
  }

  return {
    http,
    withToken,
    askCode,
    verify,
    saveDetails,
    startPayment,
    newCheckout,
    proved,
    pay,
    /** A Nepali mobile no other test in the run has used, as its owner types it, on Ncell's 980. */
    nextNumber: () => `980${String(base + (numbers += 1)).padStart(7, '0')}`,
    /** A UK mobile no other test in the run has used, as its owner types it. */
    nextUkNumber: () => `074${String(base + (numbers += 1)).padStart(8, '0')}`,
    e164: (local: string) => `+977${local}`,
    paidByPhone,
    paidWithEmail,
  };
}
