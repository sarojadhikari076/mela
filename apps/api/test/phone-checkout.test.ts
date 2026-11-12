import { checkoutSchema, orderDetailSchema, problemSchema } from '@mela/contracts';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { EnvService } from '#core/config/env.service.js';
import { SmsNotSentError } from '#core/sms/sms-sender.js';
import { Clock } from '#core/time/clock.js';

import { phoneSaleSteps, startPhoneSale, type PhoneSale } from './support/phone-sale.js';
import { BUYER_PAYS_MINOR } from './support/rupees.js';

const MINUTE_MS = 60_000;
/** Rs 10 for a Nepali number on a rupee event, and Rs 50 for one abroad (decision 453). */
const FEE_AT_HOME = 1_000;
const FEE_ABROAD = 5_000;

/**
 * Decisions 453 and 454: any buyer on any event with something to pay can have their tickets
 * texted, for a fee, to a mobile in a country Mela texts, once they prove it with a code. Every
 * code is Mela's cost until the order pays the fee, so each limit is proved here. Texting the
 * tickets themselves is `ticket-texts.test.ts`.
 */
let phoneSale: PhoneSale;

const {
  askCode,
  verify,
  saveDetails,
  startPayment,
  newCheckout,
  proved,
  nextNumber,
  nextUkNumber,
  e164,
  pay,
} = phoneSaleSteps(() => phoneSale);

const codeProblem = async (response: Promise<{ body: unknown }>) =>
  problemSchema.parse((await response).body).code;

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

describe('offering SMS', () => {
  it('offers it on an order with something to pay, priced at home and abroad', async () => {
    expect((await newCheckout()).sms).toEqual({
      countries: ['NP', 'GB', 'IE', 'US', 'CA', 'AU', 'NZ'],
      homeCountry: 'NP',
      feeAtHome: { amountMinor: FEE_AT_HOME, currency: 'NPR' },
      feeAbroad: { amountMinor: FEE_ABROAD, currency: 'NPR' },
    });
  });

  it('does not offer it on a free order, nor text a code for one', async () => {
    const checkout = await newCheckout(phoneSale.freeTicketId);

    expect(checkout.sms).toBeNull();
    expect(await codeProblem(askCode(checkout, nextNumber()).expect(422))).toBe(
      'PHONE_CHANNEL_NOT_OFFERED',
    );
    expect(phoneSale.sms.sent).toHaveLength(0);
  });

  it('offers only the countries a gateway here texts', async () => {
    phoneSale.sms.offline.add('NP');

    const checkout = await newCheckout();

    expect(checkout.sms?.countries).toEqual(['GB', 'IE', 'US', 'CA', 'AU', 'NZ']);
    expect(await codeProblem(askCode(checkout, nextNumber()).expect(422))).toBe(
      'PHONE_CHANNEL_NOT_OFFERED',
    );
  });
});

describe('proving the number', () => {
  it('texts a six-digit code through Sparrow, and records it without charging anyone', async () => {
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
        provider: 'SPARROW',
      },
    ]);
  });

  it('texts a UK mobile through Twilio, read in the country its field was set to', async () => {
    const checkout = await newCheckout();
    const phone = nextUkNumber();

    await askCode(checkout, phone, 'GB').expect(200);

    const view = checkoutSchema.parse(
      (await verify(checkout, phoneSale.sms.codeFor(phone, 'GB') ?? '').expect(200)).body,
    );

    expect(view).toMatchObject({ phone: `+44${phone.slice(1)}`, isPhoneVerified: true });
    expect(
      await phoneSale.prisma.message.findFirstOrThrow({ where: { checkoutId: checkout.id } }),
    ).toMatchObject({ provider: 'TWILIO' });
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

    expect(await codeProblem(verify(checkout, wrong).expect(422))).toBe('PHONE_CODE_NOT_VALID');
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

    expect(await codeProblem(askCode(await newCheckout(), phone).expect(429))).toBe(
      'PHONE_CODE_LIMIT',
    );
    expect(phoneSale.sms.sent).toHaveLength(5);
  });

  it("stops every code at Mela's daily ceiling, and says to use email", async () => {
    const env = phoneSale.app.get(EnvService);
    const get = env.get.bind(env);

    vi.spyOn(env, 'get').mockImplementation((key: Parameters<typeof get>[0]) =>
      key === 'SMS_DAILY_LIMIT' ? 0 : get(key),
    );

    expect(await codeProblem(askCode(await newCheckout(), nextNumber()).expect(503))).toBe(
      'SMS_UNAVAILABLE',
    );
    expect(phoneSale.sms.sent).toHaveLength(0);
  });

  it('records nothing and says so when the gateway is down', async () => {
    const checkout = await newCheckout();

    phoneSale.sms.send.mockRejectedValueOnce(new SmsNotSentError('No Credits Available'));

    expect(await codeProblem(askCode(checkout, nextNumber()).expect(503))).toBe('SMS_UNAVAILABLE');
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
    expect(await codeProblem(askCode(checkout, phone).expect(429))).toBe('PHONE_CODE_LIMIT');

    at(2);
    await askCode(checkout, phone).expect(200);
    at(4);
    await askCode(checkout, phone).expect(200);
    at(6);
    await askCode(checkout, phone).expect(429);
    expect(phoneSale.sms.sent).toHaveLength(3);
  });

  it.each([
    ['a landline', '01 4412345', 'NP'],
    ['a country Mela does not text', '+91 98123 45678', 'NP'],
    ['a Caribbean number that shares +1', '+1 876 555 0123', 'US'],
  ] as const)('refuses %s without texting it', async (_what, phone, country) => {
    expect(await codeProblem(askCode(await newCheckout(), phone, country).expect(422))).toBe(
      'PHONE_NOT_TEXTABLE',
    );
    expect(phoneSale.sms.sent).toHaveLength(0);
  });

  it('says so when the gateway refuses the number', async () => {
    const checkout = await newCheckout();
    const phone = nextNumber();

    phoneSale.sms.refused.add(e164(phone));

    expect(await codeProblem(askCode(checkout, phone).expect(422))).toBe('PHONE_UNREACHABLE');
    expect(
      await phoneSale.prisma.message.findMany({ where: { checkoutId: checkout.id } }),
    ).toMatchObject([{ status: 'FAILED' }]);
  });

  it('keeps the proof for the same number however it is typed, and forgets it for another', async () => {
    const checkout = await newCheckout();
    const phone = nextNumber();

    await proved(checkout, phone);

    const unticked = checkoutSchema.parse(
      (await saveDetails(checkout, { phone: e164(phone), phoneChannel: null }).expect(200)).body,
    );

    expect(unticked.isPhoneVerified).toBe(true);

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

describe('paying for SMS', () => {
  it('refuses to start a payment with no email and no proved number', async () => {
    const checkout = await newCheckout();

    await saveDetails(checkout, { phone: nextNumber(), phoneChannel: 'SMS', email: '' }).expect(
      200,
    );

    expect(await codeProblem(startPayment(checkout).expect(422))).toBe('CONTACT_REQUIRED');
    expect(phoneSale.khalti.latestFor(checkout.id)).toBeUndefined();
  });

  it('adds the fee to what the buyer pays and to Mela’s fee, and the order keeps both', async () => {
    const checkout = await newCheckout();
    const phone = nextNumber();

    await proved(checkout, phone);

    const priced = checkoutSchema.parse(
      (await saveDetails(checkout, { phone, phoneChannel: 'SMS', email: '' }).expect(200)).body,
    );

    expect(priced.messageFee.amountMinor).toBe(FEE_AT_HOME);
    expect(priced.total.amountMinor).toBe(BUYER_PAYS_MINOR + FEE_AT_HOME);

    const order = await pay(checkout);

    expect(order).toMatchObject({
      email: '',
      phone: e164(phone),
      phoneChannel: 'SMS',
      sendEmail: false,
      messageFeeMinor: FEE_AT_HOME,
      totalMinor: BUYER_PAYS_MINOR + FEE_AT_HOME,
    });
    expect(order.phoneVerifiedAt).not.toBeNull();

    const detail = orderDetailSchema.parse(
      (await phoneSale.sale.asOwner('get', `/orders/${order.id}`).expect(200)).body,
    );

    // The organiser's share is the same as without SMS: the fee is Mela's.
    expect(detail).toMatchObject({
      phoneChannel: 'SMS',
      isPhoneVerified: true,
      messageFee: { amountMinor: FEE_AT_HOME },
      organiserReceives: { amountMinor: 150_000 },
    });
  });

  it('charges the fee abroad for a number outside Nepal', async () => {
    const checkout = await newCheckout();
    const phone = nextUkNumber();

    await proved(checkout, phone, 'GB');
    await saveDetails(checkout, {
      phone,
      phoneCountry: 'GB',
      phoneChannel: 'SMS',
      email: '',
    }).expect(200);

    expect((await pay(checkout)).messageFeeMinor).toBe(FEE_ABROAD);
  });

  it('charges nothing, and texts nothing, when the buyer has an email and leaves SMS off', async () => {
    const checkout = await newCheckout();
    const phone = nextNumber();

    await proved(checkout, phone);
    await saveDetails(checkout, { phone, phoneChannel: null, email: 'ada@example.com' }).expect(
      200,
    );

    expect(await pay(checkout)).toMatchObject({
      messageFeeMinor: 0,
      phoneChannel: null,
      totalMinor: BUYER_PAYS_MINOR,
    });
  });

  it('asks a free order’s buyer for an email, because SMS is only on an order with a payment', async () => {
    const checkout = await newCheckout(phoneSale.freeTicketId);

    await saveDetails(checkout, { phone: nextNumber(), phoneChannel: null, email: '' }).expect(200);

    expect(await codeProblem(startPayment(checkout).expect(422))).toBe('CONTACT_REQUIRED');
    expect(
      await codeProblem(
        saveDetails(checkout, { phone: nextNumber(), phoneChannel: 'SMS', email: '' }).expect(422),
      ),
    ).toBe('PHONE_CHANNEL_NOT_OFFERED');
  });
});

it('asks for a postcode only for a UK address', async () => {
  await saveDetails(await newCheckout(), { country: 'NP', postcode: '' }).expect(200);
  await saveDetails(await newCheckout(), { country: 'GB', postcode: '' }).expect(422);
});
