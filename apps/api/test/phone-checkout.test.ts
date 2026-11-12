import { checkoutSchema, eventSchema, orderDetailSchema, problemSchema } from '@mela/contracts';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { EnvService } from '#core/config/env.service.js';
import { SmsNotSentError } from '#core/sms/sms-sender.js';
import { Clock } from '#core/time/clock.js';

import { createOrganization, DASHBOARD_ORIGIN } from './support/accounts.js';
import { eventPayload } from './support/payloads.js';
import { phoneSaleSteps, startPhoneSale, type PhoneSale } from './support/phone-sale.js';

const MINUTE_MS = 60_000;

/**
 * Decisions 447 and 448: an organiser lets a rupee event's tickets go by SMS, and a buyer proves
 * the number with a texted code before paying, after which the email may be left out. Every code is
 * a paid SMS, so each limit is proved here, and so is what the organiser is charged. Texting the
 * tickets themselves is `ticket-texts.test.ts`.
 */
let phoneSale: PhoneSale;

const {
  http,
  askCode,
  verify,
  saveDetails,
  startPayment,
  newCheckout,
  proved,
  nextNumber,
  e164,
  setChannels,
  withToken,
} = phoneSaleSteps(() => phoneSale);

beforeAll(async () => {
  phoneSale = await startPhoneSale();
});

beforeEach(() => {
  phoneSale.sms.reset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await phoneSale.app.close();
});

describe('choosing how tickets go', () => {
  it('lets a rupee event send tickets by SMS', async () => {
    const event = eventSchema.parse(
      (
        await http()
          .get(
            `/v1/organizations/${phoneSale.sale.organizationId}/events/${phoneSale.sale.event.id}`,
          )
          .set('Cookie', phoneSale.sale.owner.cookie)
          .set('Origin', DASHBOARD_ORIGIN)
          .expect(200)
      ).body,
    );

    expect(event.ticketChannels).toEqual(['EMAIL', 'SMS']);
  });

  it('refuses SMS on an event in pounds, where Mela has no payout to take the charge from', async () => {
    const { id: organizationId } = await createOrganization(
      phoneSale.app,
      phoneSale.sale.owner,
      'GBP',
    );
    const refused = await http()
      .post(`/v1/organizations/${organizationId}/events`)
      .set('Cookie', phoneSale.sale.owner.cookie)
      .set('Origin', DASHBOARD_ORIGIN)
      .send(eventPayload({ ticketChannels: ['EMAIL', 'SMS'] }))
      .expect(422);

    expect(problemSchema.parse(refused.body).code).toBe('TICKET_CHANNEL_NOT_OFFERED');
  });

  it('refuses an event with no way to send tickets at all', async () => {
    await setChannels([], 422);
  });

  it('gives a new checkout the channels the event has when it starts', async () => {
    const checkout = await newCheckout();

    expect(checkout).toMatchObject({
      ticketChannels: ['EMAIL', 'SMS'],
      phoneChannel: null,
      isPhoneVerified: false,
    });
  });
});

describe('proving the number', () => {
  it('texts a six-digit code, and charges the organiser for it', async () => {
    const checkout = await newCheckout();
    const phone = nextNumber();

    await askCode(checkout, phone).expect(200);

    expect(phoneSale.sms.sent).toHaveLength(1);
    expect(phoneSale.sms.sent[0]).toMatchObject({ to: e164(phone), tag: 'checkout-code' });
    expect(phoneSale.sms.codeFor(phone)).toMatch(/^\d{6}$/);
    expect(
      await phoneSale.prisma.message.findMany({ where: { checkoutId: checkout.id } }),
    ).toMatchObject([
      {
        organizationId: phoneSale.sale.organizationId,
        purpose: 'CODE',
        status: 'SENT',
        segments: 1,
        chargeMinor: 200,
        currency: 'NPR',
      },
    ]);
  });

  it('proves the number with the right code, in whatever form it was typed', async () => {
    const checkout = await newCheckout();
    const phone = nextNumber();

    await askCode(checkout, `+977 ${phone.slice(0, 3)}-${phone.slice(3)}`).expect(200);

    const view = checkoutSchema.parse(
      (await verify(checkout, phoneSale.sms.codeFor(phone) ?? '').expect(200)).body,
    );

    expect(view).toMatchObject({ phone: e164(phone), phoneChannel: 'SMS', isPhoneVerified: true });
  });

  it('refuses a wrong code, and a used one', async () => {
    const checkout = await newCheckout();
    const phone = nextNumber();

    await askCode(checkout, phone).expect(200);

    const code = phoneSale.sms.codeFor(phone) ?? '';
    const wrong = code === '000000' ? '111111' : '000000';

    expect(problemSchema.parse((await verify(checkout, wrong).expect(422)).body).code).toBe(
      'PHONE_CODE_NOT_VALID',
    );
    await verify(checkout, code).expect(200);
    await verify(checkout, code).expect(422);
  });

  it('gives a code five guesses, and then not even the right one works', async () => {
    const checkout = await newCheckout();
    const phone = nextNumber();

    await askCode(checkout, phone).expect(200);

    const code = phoneSale.sms.codeFor(phone) ?? '';
    const wrong = code === '000000' ? '111111' : '000000';

    for (let guess = 0; guess < 5; guess += 1) {
      await verify(checkout, wrong).expect(422);
    }

    await verify(checkout, code).expect(422);
  });

  it('refuses a code that has expired', async () => {
    const checkout = await newCheckout();
    const phone = nextNumber();

    await askCode(checkout, phone).expect(200);
    vi.spyOn(phoneSale.app.get(Clock), 'now').mockReturnValue(
      new Date(Date.now() + 11 * MINUTE_MS),
    );

    await verify(checkout, phoneSale.sms.codeFor(phone) ?? '').expect(422);
  });
});

describe('the limits on codes', () => {
  it('sends one number five codes an hour, however many checkouts ask', async () => {
    const phone = nextNumber();

    for (let code = 0; code < 5; code += 1) {
      await askCode(await newCheckout(), phone).expect(200);
    }

    const refused = await askCode(await newCheckout(), phone).expect(429);

    expect(problemSchema.parse(refused.body).code).toBe('PHONE_CODE_LIMIT');
    expect(phoneSale.sms.sent).toHaveLength(5);
  });

  it("stops every code at Mela's daily ceiling, and says to use email", async () => {
    const env = phoneSale.app.get(EnvService);
    const get = env.get.bind(env);

    vi.spyOn(env, 'get').mockImplementation((key: Parameters<typeof get>[0]) =>
      key === 'SMS_DAILY_LIMIT' ? 0 : get(key),
    );

    const refused = await askCode(await newCheckout(), nextNumber()).expect(503);

    expect(problemSchema.parse(refused.body).code).toBe('SMS_UNAVAILABLE');
    expect(phoneSale.sms.sent).toHaveLength(0);
  });

  it('charges nothing and says so when the gateway is down', async () => {
    const checkout = await newCheckout();

    phoneSale.sms.send.mockRejectedValueOnce(new SmsNotSentError('No Credits Available'));

    const refused = await askCode(checkout, nextNumber()).expect(503);

    expect(problemSchema.parse(refused.body).code).toBe('SMS_UNAVAILABLE');
    expect(await phoneSale.prisma.message.findMany({ where: { checkoutId: checkout.id } })).toEqual(
      [],
    );
  });

  it('sends another code only a minute after the last, and three in all', async () => {
    const checkout = await newCheckout();
    const phone = nextNumber();
    const clock = vi.spyOn(phoneSale.app.get(Clock), 'now');
    const at = (minutes: number) =>
      clock.mockReturnValue(new Date(Date.now() + minutes * MINUTE_MS));

    await askCode(checkout, phone).expect(200);

    const tooSoon = await askCode(checkout, phone).expect(429);

    expect(problemSchema.parse(tooSoon.body).code).toBe('PHONE_CODE_LIMIT');

    at(2);
    await askCode(checkout, phone).expect(200);
    at(4);
    await askCode(checkout, phone).expect(200);
    at(6);
    await askCode(checkout, phone).expect(429);
    expect(phoneSale.sms.sent).toHaveLength(3);
  });

  it('refuses a number that is not a Nepali mobile without texting it', async () => {
    const checkout = await newCheckout();

    await askCode(checkout, '+447700900123').expect(422);
    expect(phoneSale.sms.sent).toHaveLength(0);
  });

  it('says so when the gateway refuses the number, and charges nothing', async () => {
    const checkout = await newCheckout();
    const phone = nextNumber();

    phoneSale.sms.refused.add(e164(phone));

    const refused = await askCode(checkout, phone).expect(422);

    expect(problemSchema.parse(refused.body).code).toBe('PHONE_UNREACHABLE');
    expect(
      await phoneSale.prisma.message.findMany({ where: { checkoutId: checkout.id } }),
    ).toMatchObject([{ status: 'FAILED', chargeMinor: 0 }]);
  });

  it('forgets the proof when the buyer changes the number', async () => {
    const checkout = await newCheckout();
    const phone = nextNumber();

    await proved(checkout, phone);

    const same = checkoutSchema.parse(
      (await saveDetails(checkout, { phone, phoneChannel: 'SMS', email: '' }).expect(200)).body,
    );

    expect(same.isPhoneVerified).toBe(true);

    const changed = checkoutSchema.parse(
      (
        await saveDetails(checkout, { phone: nextNumber(), phoneChannel: 'SMS', email: '' }).expect(
          200,
        )
      ).body,
    );

    expect(changed.isPhoneVerified).toBe(false);
  });
});

describe('paying with a number and no email', () => {
  it('refuses to start a payment with no email and no proved number', async () => {
    const checkout = await newCheckout();

    await saveDetails(checkout, { phone: nextNumber(), phoneChannel: 'SMS', email: '' }).expect(
      200,
    );

    const refused = await startPayment(checkout).expect(422);

    expect(problemSchema.parse(refused.body).code).toBe('CONTACT_REQUIRED');
    expect(phoneSale.khalti.latestFor(checkout.id)).toBeUndefined();
  });

  it('takes a payment once the number is proved, and the order keeps the proof', async () => {
    const checkout = await newCheckout();
    const phone = nextNumber();

    await proved(checkout, phone);
    await saveDetails(checkout, { phone, phoneChannel: 'SMS', email: '' }).expect(200);
    await startPayment(checkout).expect(200);
    phoneSale.khalti.pay(phoneSale.khalti.latestFor(checkout.id)?.[0] ?? '');
    await withToken(http().post(`/v1/checkouts/${checkout.id}/payment/confirm`), checkout).expect(
      200,
    );

    const order = await phoneSale.prisma.order.findFirstOrThrow({
      where: { checkoutId: checkout.id },
    });

    expect(order).toMatchObject({
      email: '',
      phone: e164(phone),
      phoneChannel: 'SMS',
      sendEmail: false,
    });
    expect(order.phoneVerifiedAt).not.toBeNull();

    const detail = orderDetailSchema.parse(
      (await phoneSale.sale.asOwner('get', `/orders/${order.id}`).expect(200)).body,
    );

    expect(detail).toMatchObject({ phoneChannel: 'SMS', isPhoneVerified: true });
  });

  it('refuses an email-only buyer once the organiser has turned email off', async () => {
    await setChannels(['SMS']);

    try {
      const checkout = await newCheckout();

      await saveDetails(checkout, { phone: nextNumber(), email: 'ada@example.com' }).expect(200);

      const refused = await startPayment(checkout).expect(422);

      expect(problemSchema.parse(refused.body).code).toBe('CONTACT_REQUIRED');
    } finally {
      await setChannels(['EMAIL', 'SMS']);
    }
  });

  it('refuses SMS on a checkout whose event never offered it', async () => {
    await setChannels(['EMAIL']);

    try {
      const checkout = await newCheckout();

      expect(
        problemSchema.parse((await askCode(checkout, nextNumber()).expect(422)).body).code,
      ).toBe('PHONE_CHANNEL_NOT_OFFERED');
      expect(phoneSale.sms.sent).toHaveLength(0);
    } finally {
      await setChannels(['EMAIL', 'SMS']);
    }
  });
});

describe('the postcode', () => {
  it('is optional outside the UK', async () => {
    const checkout = await newCheckout();

    await saveDetails(checkout, { country: 'NP', postcode: '' }).expect(200);
  });

  it('is still required for a UK address', async () => {
    const checkout = await newCheckout();

    await saveDetails(checkout, { country: 'GB', postcode: '' }).expect(422);
  });
});
