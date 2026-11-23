import {
  checkoutPaymentSchema,
  checkoutSchema,
  orderDetailSchema,
  problemSchema,
  type CreatedCheckout,
  type PaymentProviderId,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';
import type { EmailSender } from '#core/email/email-sender.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { LatePaymentEmailHandler } from '../src/modules/checkout/application/late-payment-email.handler.js';
import { LATE_PAYMENT_REFUNDED_TOPIC } from '../src/modules/checkout/domain/checkout-topics.js';
import { CheckoutsRepository } from '../src/modules/checkout/infrastructure/checkouts.repository.js';
import { EventsService } from '../src/modules/events/index.js';
import { OrdersRepository, OrderTimeline } from '../src/modules/orders/index.js';
import { OrderEmailService } from '../src/modules/ticketing/application/order-email.service.js';
import { TicketPdfService } from '../src/modules/ticketing/application/ticket-pdf.service.js';
import { TicketIssuer, TicketKeys, TicketsRepository } from '../src/modules/ticketing/index.js';

import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { FAKE_ESEWA_FORM_URL, FakeEsewa } from './support/fake-esewa.js';
import { FakeKhalti } from './support/fake-khalti.js';
import { NO_REGISTRY } from './support/handlers.js';
import { BUYER_PAYS_MINOR, rupeeCheckout, rupeeSale, type RupeeSale } from './support/rupees.js';

const SUPPORT_EMAIL = 'support@mela.test';

/**
 * Decision 437: rupees can be paid through eSewa as well as Khalti, and the buyer chooses. The
 * browser posts a form signed here, so the amount is the server's, and only eSewa's status check
 * is trusted. eSewa takes each form once and has no refund call, so a checkout never has two
 * payments open, and money that must go back is sent back by hand.
 */
let app: INestApplication<App>;
let prisma: PrismaService;
let esewa: FakeEsewa;
let khalti: FakeKhalti;
let sale: RupeeSale;

const http = () => request(app.getHttpServer());
const withToken = (call: request.Test, { token }: CreatedCheckout) =>
  call.set('x-checkout-token', token);
const startPayment = (checkout: CreatedCheckout, provider?: PaymentProviderId) =>
  withToken(http().post(`/v1/checkouts/${checkout.id}/payment`), checkout).send(
    provider ? { provider } : {},
  );
const confirm = (checkout: CreatedCheckout) =>
  withToken(http().post(`/v1/checkouts/${checkout.id}/payment/confirm`), checkout);
const checkoutRow = ({ id }: CreatedCheckout) =>
  prisma.checkout.findUniqueOrThrow({ where: { id } });
const transactionOf = ({ id }: CreatedCheckout) => esewa.latestFor(id)?.[0] ?? '';
const checkout = () => rupeeCheckout(app, sale);

/** The confirmation email, as the worker would send it, into `sender`. */
const orderEmails = (sender: EmailSender) =>
  new OrderEmailService(
    app.get(OrderTimeline, { strict: false }),
    app.get(TicketsRepository, { strict: false }),
    app.get(TicketIssuer, { strict: false }),
    app.get(EventsService, { strict: false }),
    sender,
    app.get(TicketPdfService, { strict: false }),
    app.get(TenantContext, { strict: false }),
    app.get(ClsService, { strict: false }),
    app.get(EnvService, { strict: false }),
    app.get(TicketKeys, { strict: false }),
    app.get(Clock, { strict: false }),
  );

async function refusal(call: request.Test) {
  return problemSchema.parse((await call.expect(409)).body).code;
}

beforeAll(async () => {
  esewa = new FakeEsewa();
  khalti = new FakeKhalti();
  app = await createHttpApp(undefined, undefined, { khalti, esewa });
  prisma = app.get(PrismaService);
  sale = await rupeeSale(app);
});

afterAll(async () => {
  await app.close();
});

describe('eSewa: choosing a wallet', () => {
  it('offers each rupee wallet set up here, Khalti first', async () => {
    const started = await checkout();
    const view = checkoutSchema.parse(
      (await withToken(http().get(`/v1/checkouts/${started.id}`), started).expect(200)).body,
    );

    expect(view.paymentProviders).toEqual(['KHALTI', 'ESEWA']);
  });

  it("sends the buyer to eSewa with a form for the server's total, and Mela as the payee", async () => {
    const started = await checkout();
    const body = checkoutPaymentSchema.parse(
      (await startPayment(started, 'ESEWA').expect(200)).body,
    );
    const [transactionUuid, payment] = esewa.latestFor(started.id) ?? [];
    const page = `/e/${sale.event.slug}/checkout/${started.id}`;

    expect(body.confirmation).toMatchObject({
      provider: 'ESEWA',
      url: FAKE_ESEWA_FORM_URL,
      fields: { transaction_uuid: transactionUuid },
    });
    expect(payment).toMatchObject({ amountMinor: BUYER_PAYS_MINOR });
    expect(payment?.successUrl).toMatch(new RegExp(`${page}$`));
    expect(payment?.failureUrl).toMatch(new RegExp(`${page}\\?payment=failed$`));
    expect(await checkoutRow(started)).toMatchObject({
      paymentProvider: 'ESEWA',
      paymentReference: transactionUuid,
      paymentAccountId: null,
      paymentUrl: null,
    });
  });

  it("refuses a wallet the checkout doesn't offer", async () => {
    expect(await refusal(startPayment(await checkout(), 'STRIPE'))).toBe('PAYMENTS_UNAVAILABLE');
  });

  it('lets the buyer change wallet only once the first payment can never be paid', async () => {
    const started = await checkout();

    await startPayment(started, 'KHALTI').expect(200);
    expect(await refusal(startPayment(started, 'ESEWA'))).toBe('PAYMENT_STILL_OPEN');

    khalti.setStatus(khalti.latestFor(started.id)?.[0] ?? '', 'User canceled');
    await startPayment(started, 'ESEWA').expect(200);

    expect(await checkoutRow(started)).toMatchObject({
      paymentProvider: 'ESEWA',
      paymentReference: transactionOf(started),
    });
  });
});

describe('eSewa: paying', () => {
  it('signs no second form while the first can still be paid, as eSewa takes each once', async () => {
    const started = await checkout();

    await startPayment(started, 'ESEWA').expect(200);
    esewa.post(transactionOf(started));

    expect(await refusal(startPayment(started, 'ESEWA'))).toBe('PAYMENT_STILL_OPEN');
  });

  it('signs a new form once eSewa says the first can never be paid', async () => {
    const started = await checkout();

    await startPayment(started, 'ESEWA').expect(200);

    const first = transactionOf(started);

    await startPayment(started, 'ESEWA').expect(200);

    expect(transactionOf(started)).not.toBe(first);
    expect((await checkoutRow(started)).paymentReference).toBe(transactionOf(started));
  });

  it('writes the order once eSewa says it is complete, collected by Mela', async () => {
    const started = await checkout();

    await startPayment(started, 'ESEWA').expect(200);
    esewa.pay(transactionOf(started));

    expect((await confirm(started).expect(200)).body).toMatchObject({ status: 'COMPLETED' });

    const order = await prisma.order.findUniqueOrThrow({ where: { checkoutId: started.id } });
    const detail = orderDetailSchema.parse(
      (await sale.asOwner('get', `/orders/${order.id}`).expect(200)).body,
    );

    expect(order).toMatchObject({
      paymentProvider: 'ESEWA',
      paymentAccountId: null,
      totalMinor: BUYER_PAYS_MINOR,
      currency: 'NPR',
    });
    expect(detail.payment).toEqual({ provider: 'ESEWA', reference: transactionOf(started) });
    // Refunded by Mela's staff from eSewa's portal, so still the organiser's to ask for (465).
    expect(detail.refundable.amountMinor).toBe(BUYER_PAYS_MINOR);
  });

  it('writes no order while eSewa has the payment pending', async () => {
    const started = await checkout();

    await startPayment(started, 'ESEWA').expect(200);
    esewa.post(transactionOf(started));

    expect((await confirm(started).expect(200)).body).toMatchObject({ status: 'OPEN' });
  });
});

describe("eSewa: the buyer's language", () => {
  it('keeps a Nepali buyer in Nepali on the way back from eSewa, and on their order', async () => {
    const started = await rupeeCheckout(app, sale, 'ne');

    await startPayment(started, 'ESEWA').expect(200);

    const [, payment] = esewa.latestFor(started.id) ?? [];

    expect(payment?.successUrl).toMatch(
      new RegExp(`/ne/e/${sale.event.slug}/checkout/${started.id}$`),
    );
    expect(await checkoutRow(started)).toMatchObject({ language: 'ne' });

    esewa.pay(transactionOf(started));
    await confirm(started).expect(200);

    expect(
      await prisma.order.findUniqueOrThrow({ where: { checkoutId: started.id } }),
    ).toMatchObject({ language: 'ne' });
  });

  it('sends their tickets in Nepali, linking to the Nepali pages, with a PDF that prints it', async () => {
    const started = await rupeeCheckout(app, sale, 'ne');

    await startPayment(started, 'ESEWA').expect(200);
    esewa.pay(transactionOf(started));
    await confirm(started).expect(200);

    const { id } = await prisma.order.findUniqueOrThrow({ where: { checkoutId: started.id } });
    const order = (await app.get(OrdersRepository, { strict: false }).find(id)) ?? expect.fail();
    const { sent, sender } = fakeEmails();

    // As the worker does, from the outbox, before the email that carries them.
    await app.get(TicketIssuer, { strict: false }).issue(order);
    await orderEmails(sender).send(order);

    const [email] = sent;
    const pdf = email?.attachments?.find(({ contentType }) => contentType === 'application/pdf');

    expect(email?.subject).toMatch(/ का लागि तपाईंका टिकट$/);
    expect(email?.html).toContain('lang="ne-NP"');
    expect(email?.html).toMatch(new RegExp(`/ne/orders/${order.code}#`));
    expect(email?.text).toContain('तपाईंको टिकट');
    // The labels are Nepali, so the Devanagari face is embedded rather than a page of `?`.
    expect(Buffer.from(pdf?.content ?? '', 'base64').toString('latin1')).toContain(
      'NotoSansDevanagari',
    );
  });

  it('follows a buyer who changed language before paying', async () => {
    const started = await checkout();

    await withToken(http().post(`/v1/checkouts/${started.id}/payment`), started)
      .send({ provider: 'ESEWA', language: 'ne' })
      .expect(200);

    expect(await checkoutRow(started)).toMatchObject({ language: 'ne' });
  });
});

describe('eSewa: money that has to go back', () => {
  it('owes back a payment that cannot become an order, and tells the buyer and support', async () => {
    const started = await checkout();

    await startPayment(started, 'ESEWA').expect(200);
    esewa.pay(transactionOf(started), BUYER_PAYS_MINOR - 100);

    expect((await confirm(started).expect(200)).body).toMatchObject({ status: 'REFUNDED' });
    expect(await prisma.order.findUnique({ where: { checkoutId: started.id } })).toBeNull();

    const [notice] = await prisma.outboxEvent.findMany({
      where: {
        topic: LATE_PAYMENT_REFUNDED_TOPIC,
        payload: { path: ['checkoutId'], equals: started.id },
      },
    });

    expect(notice?.payload).toEqual({
      checkoutId: started.id,
      amountMinor: BUYER_PAYS_MINOR - 100,
      reason: 'NOT_ISSUED',
      byHand: true,
    });

    const { sent, sender } = fakeEmails();
    const env = app.get(EnvService);

    await new LatePaymentEmailHandler(
      NO_REGISTRY,
      app.get(CheckoutsRepository, { strict: false }),
      app.get(EventsService, { strict: false }),
      sender,
      app.get(TenantContext, { strict: false }),
      app.get(ClsService, { strict: false }),
      { get: (key) => (key === 'SUPPORT_EMAIL' ? SUPPORT_EMAIL : env.get(key)) } as EnvService,
    ).handle(notice?.payload);

    // Support first, so a failure retries the request to send it before the promise to the buyer.
    expect(sent.map(({ to, subject }) => ({ to, subject }))).toEqual([
      {
        to: SUPPORT_EMAIL,
        subject: expect.stringMatching(/^Refund Rs\s1,574 by hand in eSewa$/) as string,
      },
      {
        to: expect.any(String) as string,
        subject: expect.stringMatching(/^We’re refunding/) as string,
      },
    ]);
    expect(sent[0]?.text).toContain(transactionOf(started));
    // Each is named, so a retried job can't send either twice.
    expect(sent.map(({ idempotencyKey }) => idempotencyKey)).toEqual([
      `refund-by-hand/${started.id}`,
      `late-payment-refund/${started.id}`,
    ]);
  });

  it('asks support to send it back for a buyer who gave only a number', async () => {
    const started = await checkout();

    await startPayment(started, 'ESEWA').expect(200);
    esewa.pay(transactionOf(started), BUYER_PAYS_MINOR - 100);
    await confirm(started).expect(200);
    // As a buyer who chose a ticket by SMS and left the email out (decision 453) is saved.
    await prisma.checkout.update({ where: { id: started.id }, data: { email: '' } });

    const { sent, sender } = fakeEmails();
    const env = app.get(EnvService);
    const notice = await prisma.outboxEvent.findFirstOrThrow({
      where: {
        topic: LATE_PAYMENT_REFUNDED_TOPIC,
        payload: { path: ['checkoutId'], equals: started.id },
      },
    });

    await new LatePaymentEmailHandler(
      NO_REGISTRY,
      app.get(CheckoutsRepository, { strict: false }),
      app.get(EventsService, { strict: false }),
      sender,
      app.get(TenantContext, { strict: false }),
      app.get(ClsService, { strict: false }),
      { get: (key) => (key === 'SUPPORT_EMAIL' ? SUPPORT_EMAIL : env.get(key)) } as EnvService,
    ).handle(notice.payload);

    expect(sent.map(({ to }) => to)).toEqual([SUPPORT_EMAIL]);
  });
});
