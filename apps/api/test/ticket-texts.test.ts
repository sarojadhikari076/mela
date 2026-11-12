import { problemSchema, salesSummarySchema } from '@mela/contracts';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { DASHBOARD_ORIGIN } from './support/accounts.js';
import { fakeEmails } from './support/emails.js';
import { orderPaidHandler } from './support/handlers.js';
import { phoneSaleSteps, startPhoneSale, type PhoneSale } from './support/phone-sale.js';

/**
 * Decision 448: an order's tickets go by SMS to the number its buyer proved, once by themselves
 * and again when the organiser resends, each a paid message the organiser is charged for, with a
 * short link that opens that order and no other. And an organiser can't leave such an order with
 * no way to reach its buyer.
 */
let phoneSale: PhoneSale;

const { http, nextNumber, e164, paidByPhone } = phoneSaleSteps(() => phoneSale);

beforeAll(async () => {
  phoneSale = await startPhoneSale();
});

beforeEach(() => {
  phoneSale.sms.reset();
});

afterAll(async () => {
  await phoneSale.app.close();
});

describe('texting the tickets', () => {
  const emails = fakeEmails();
  const handler = () => orderPaidHandler(phoneSale.app, emails.sender);

  beforeEach(() => {
    emails.reset();
  });

  it('texts the tickets once, with a short link that opens them, and charges for it', async () => {
    const phone = nextNumber();
    const order = await paidByPhone(phone);

    await handler().handle({ orderId: order.id });
    await handler().handle({ orderId: order.id });

    expect(emails.sent).toHaveLength(0);
    expect(phoneSale.sms.sent).toHaveLength(1);

    const [text] = phoneSale.sms.sent;
    const link = new RegExp(`/orders/${order.code}#([\\w-]{16})$`).exec(text?.text ?? '');

    expect(text).toMatchObject({ to: e164(phone), tag: 'tickets' });
    expect(text?.text).toMatch(/^Mela: 1 ticket for /);
    expect(link).not.toBeNull();
    await http()
      .get(`/v1/orders/${order.code}`)
      .set('x-order-token', link?.[1] ?? '')
      .expect(200);
    expect(await phoneSale.prisma.message.findMany({ where: { orderId: order.id } })).toMatchObject(
      [{ purpose: 'TICKETS', status: 'SENT', chargeMinor: 200, currency: 'NPR' }],
    );
    expect(
      await phoneSale.prisma.orderEvent.findMany({
        where: { orderId: order.id, type: 'TICKETS_TEXTED' },
      }),
    ).toHaveLength(1);
  });

  it('texts them again when the organiser resends, as a new charge', async () => {
    const order = await paidByPhone(nextNumber());

    await handler().handle({ orderId: order.id });
    await handler().resend({ orderId: order.id });

    expect(phoneSale.sms.sent.map(({ tag }) => tag)).toEqual(['tickets', 'tickets-resent']);
    expect(emails.sent).toHaveLength(0);
    expect(
      (
        await phoneSale.prisma.message.findMany({
          where: { orderId: order.id },
          orderBy: { createdAt: 'asc' },
        })
      ).map(({ purpose, chargeMinor }) => [purpose, chargeMinor]),
    ).toEqual([
      ['TICKETS', 200],
      ['RESEND', 200],
    ]);
  });

  it("lists the event's SMS as a charge, priced per SMS, with refusals free", async () => {
    const order = await paidByPhone(nextNumber());
    const refused = nextNumber();
    const before = salesSummarySchema.parse(
      (await phoneSale.sale.asOwner('get', `/events/${phoneSale.sale.event.id}/sales`).expect(200))
        .body,
    ).charges;

    const second = await paidByPhone(refused);

    await handler().handle({ orderId: order.id });
    phoneSale.sms.refused.add(e164(refused));
    await handler().handle({ orderId: second.id });

    const [sms] = salesSummarySchema.parse(
      (await phoneSale.sale.asOwner('get', `/events/${phoneSale.sale.event.id}/sales`).expect(200))
        .body,
    ).charges;
    const [earlier] = before;

    expect(sms).toMatchObject({
      kind: 'SMS',
      failed: (earlier?.failed ?? 0) + 1,
      unitPrice: { amountMinor: 200, currency: 'NPR' },
    });
    // Since `before`: the second buyer's code and the first one's tickets, one segment at Rs 2 each.
    expect((sms?.sent ?? 0) - (earlier?.sent ?? 0)).toBe(2);
    expect((sms?.total.amountMinor ?? 0) - (earlier?.total.amountMinor ?? 0)).toBe(400);
  });

  it('records a number the gateway refuses, and charges nothing', async () => {
    const phone = nextNumber();
    const order = await paidByPhone(phone);

    phoneSale.sms.refused.add(e164(phone));
    await handler().handle({ orderId: order.id });

    expect(await phoneSale.prisma.message.findMany({ where: { orderId: order.id } })).toMatchObject(
      [{ status: 'FAILED', chargeMinor: 0 }],
    );
    expect(
      await phoneSale.prisma.orderEvent.findMany({
        where: { orderId: order.id, type: 'TICKETS_TEXT_FAILED' },
      }),
    ).toHaveLength(1);
  });

  it("opens no other order with one order's short link", async () => {
    const first = await paidByPhone(nextNumber());
    const second = await paidByPhone(nextNumber());

    await handler().handle({ orderId: first.id });

    const tag = /#([\w-]{16})$/.exec(phoneSale.sms.sent[0]?.text ?? '')?.[1] ?? '';

    await http().get(`/v1/orders/${second.code}`).set('x-order-token', tag).expect(404);
  });
});

describe('the organiser editing a buyer who gave only a number', () => {
  const edit = async (orderId: string, change: Record<string, unknown>, status: number) => {
    const { version } = await phoneSale.prisma.order.findUniqueOrThrow({ where: { id: orderId } });

    return http()
      .patch(`/v1/organizations/${phoneSale.sale.organizationId}/orders/${orderId}`)
      .set('Cookie', phoneSale.sale.owner.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .set('If-Match', String(version))
      .send({
        firstName: 'Ada',
        lastName: 'Byron',
        email: '',
        addressLine1: '',
        addressLine2: '',
        city: '',
        postcode: '',
        country: '',
        ...change,
      })
      .expect(status);
  };

  it('keeps the order with no email while the proved number stays', async () => {
    const phone = nextNumber();
    const order = await paidByPhone(phone);

    await edit(order.id, { phone: e164(phone), firstName: 'Ada Lovelace' }, 200);
  });

  it('refuses to take away the number when there is no email to fall back on', async () => {
    const order = await paidByPhone(nextNumber());
    const refused = await edit(order.id, { phone: e164(nextNumber()) }, 422);

    expect(problemSchema.parse(refused.body).code).toBe('CONTACT_REQUIRED');
  });

  it('unproves a changed number, so nothing is ever texted to it', async () => {
    const order = await paidByPhone(nextNumber());

    await edit(order.id, { phone: e164(nextNumber()), email: 'ada@example.com' }, 200);

    expect(
      await phoneSale.prisma.order.findUniqueOrThrow({ where: { id: order.id } }),
    ).toMatchObject({
      phoneChannel: null,
      phoneVerifiedAt: null,
    });
  });
});
