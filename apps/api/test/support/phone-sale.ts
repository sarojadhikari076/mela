import { randomInt, randomUUID } from 'node:crypto';

import { createdCheckoutSchema, type CreatedCheckout, type TicketChannel } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import { PrismaService } from '#core/database/prisma.service.js';

import { DASHBOARD_ORIGIN } from './accounts.js';
import { createHttpApp } from './create-http-app.js';
import { FakeKhalti } from './fake-khalti.js';
import { fakeSms, type FakeSms } from './fake-sms.js';
import { buyerPayload, eventPayload } from './payloads.js';
import { rupeeSale, type RupeeSale } from './rupees.js';

/** A rupee event that sends tickets by SMS, with the gateway and Khalti both faked (448). */
export type PhoneSale = {
  app: INestApplication<App>;
  prisma: PrismaService;
  sms: FakeSms;
  khalti: FakeKhalti;
  sale: RupeeSale;
};

export async function startPhoneSale(): Promise<PhoneSale> {
  const sms = fakeSms();
  const khalti = new FakeKhalti();
  const app = await createHttpApp(undefined, undefined, { khalti, sms: sms.sender });
  const phoneSale = {
    app,
    prisma: app.get(PrismaService),
    sms,
    khalti,
    sale: await rupeeSale(app),
  };

  await phoneSaleSteps(() => phoneSale).setChannels(['EMAIL', 'SMS']);

  return phoneSale;
}

/**
 * The steps a buyer and an organiser take, bound to a sale that a file's `beforeAll` makes later,
 * so a test file can name them at the top and call them inside its tests.
 */
export function phoneSaleSteps(current: () => PhoneSale) {
  const http = () => request(current().app.getHttpServer());
  const withToken = (call: request.Test, { token }: CreatedCheckout) =>
    call.set('x-checkout-token', token);
  // Redis is shared by every file in a run, and a number may have five codes an hour, so each
  // file's numbers start somewhere of their own.
  const base = randomInt(1_000, 9_999) * 10_000;
  let numbers = 0;

  const askCode = (checkout: CreatedCheckout, phone: string) =>
    withToken(http().post(`/v1/checkouts/${checkout.id}/phone-code`), checkout).send({
      phone,
      channel: 'SMS',
    });
  const verify = (checkout: CreatedCheckout, code: string) =>
    withToken(http().post(`/v1/checkouts/${checkout.id}/phone-code/verify`), checkout).send({
      code,
    });
  const saveDetails = (checkout: CreatedCheckout, change: Record<string, unknown>) =>
    withToken(http().patch(`/v1/checkouts/${checkout.id}`), checkout).send(
      buyerPayload({ country: 'NP', postcode: '', ...change }),
    );
  const startPayment = (checkout: CreatedCheckout) =>
    withToken(http().post(`/v1/checkouts/${checkout.id}/payment`), checkout);

  async function newCheckout(): Promise<CreatedCheckout> {
    const { sale } = current();
    const created = await http()
      .post('/v1/checkouts')
      .send({
        eventSlug: sale.event.slug,
        clientKey: randomUUID(),
        deviceKey: randomUUID(),
        lines: [{ ticketTypeId: sale.ticketId, quantity: 1, choiceIds: [] }],
      })
      .expect(201);

    return createdCheckoutSchema.parse(created.body);
  }

  async function proved(checkout: CreatedCheckout, phone: string) {
    await askCode(checkout, phone).expect(200);
    await verify(checkout, current().sms.codeFor(phone) ?? '').expect(200);
  }

  /** Edits the sale's event, as its owner does in the dashboard, and expects `status`. */
  async function setChannels(channels: TicketChannel[], status = 200) {
    const { prisma, sale } = current();
    const { version } = await prisma.event.findUniqueOrThrow({ where: { id: sale.event.id } });

    return http()
      .patch(`/v1/organizations/${sale.organizationId}/events/${sale.event.id}`)
      .set('Cookie', sale.owner.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .set('If-Match', String(version))
      .send(eventPayload({ refundPolicy: 'UP_TO_7_DAYS', ticketChannels: channels }))
      .expect(status);
  }

  /** A paid order from a buyer who proved `phone` and gave no email. */
  async function paidByPhone(phone: string) {
    const { khalti, prisma, sms } = current();
    const checkout = await newCheckout();

    await proved(checkout, phone);
    await saveDetails(checkout, { phone, phoneChannel: 'SMS', email: '' }).expect(200);
    await startPayment(checkout).expect(200);
    khalti.pay(khalti.latestFor(checkout.id)?.[0] ?? '');
    await withToken(http().post(`/v1/checkouts/${checkout.id}/payment/confirm`), checkout).expect(
      200,
    );
    sms.reset();

    return prisma.order.findFirstOrThrow({ where: { checkoutId: checkout.id } });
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
    /** A Nepali mobile no other test in the run has used, as its owner types it. */
    nextNumber: () => `98${String(base + (numbers += 1)).padStart(8, '0')}`,
    e164: (local: string) => `+977${local}`,

    setChannels,
    paidByPhone,
  };
}
