import { checkoutSchema, problemSchema } from '@mela/contracts';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { phoneSaleSteps, startPhoneSale, type PhoneSale } from './support/phone-sale.js';
import { BUYER_PAYS_MINOR } from './support/rupees.js';

/**
 * Decision 590. A payment is made for a total, and the message fee is part of it, so a payment
 * can't outlive the choice that set the fee: the buyer would pay the old total and be refunded
 * instead of getting tickets. A promo code's half of this is `checkout-promo.test.ts`.
 */
let phoneSale: PhoneSale;

const { saveDetails, startPayment, newCheckout, proved, nextNumber } = phoneSaleSteps(
  () => phoneSale,
);

const codeProblem = async (response: Promise<{ body: unknown }>) =>
  problemSchema.parse((await response).body).code;

beforeAll(async () => {
  phoneSale = await startPhoneSale();
});

beforeEach(() => {
  phoneSale.sms.reset();
});

afterAll(async () => {
  await phoneSale.app.close();
});

describe('changing how tickets are sent once a payment has started', () => {
  const rowOf = (id: string) => phoneSale.prisma.checkout.findUniqueOrThrow({ where: { id } });

  async function payingBySms() {
    const checkout = await newCheckout();
    const phone = nextNumber();

    await proved(checkout, phone);
    await saveDetails(checkout, { phone, phoneChannel: 'SMS', email: '' }).expect(200);
    await startPayment(checkout).expect(200);

    return { checkout, phone, started: await rowOf(checkout.id) };
  }

  it('keeps the payment when the buyer only corrects their name', async () => {
    const { checkout, phone, started } = await payingBySms();

    await saveDetails(checkout, {
      phone,
      phoneChannel: 'SMS',
      email: '',
      firstName: 'Corrected',
    }).expect(200);

    expect(await rowOf(checkout.id)).toMatchObject({
      firstName: 'Corrected',
      paymentReference: started.paymentReference,
      paymentAttempt: started.paymentAttempt,
    });
  });

  it('refuses a switch to email while the wallet link is still open', async () => {
    const { checkout, phone, started } = await payingBySms();

    expect(
      await codeProblem(
        saveDetails(checkout, { phone, phoneChannel: null, email: 'b@example.com' }).expect(409),
      ),
    ).toBe('PAYMENT_IN_PROGRESS');
    expect(await rowOf(checkout.id)).toMatchObject({
      phoneChannel: 'SMS',
      paymentReference: started.paymentReference,
    });
  });

  it('takes the payment back and reprices once the wallet link is over', async () => {
    const { checkout, phone, started } = await payingBySms();

    phoneSale.khalti.setStatus(started.paymentReference ?? '', 'Expired');

    const repriced = checkoutSchema.parse(
      (
        await saveDetails(checkout, { phone, phoneChannel: null, email: 'b@example.com' }).expect(
          200,
        )
      ).body,
    );
    const after = await rowOf(checkout.id);

    expect(repriced.total.amountMinor).toBe(BUYER_PAYS_MINOR);
    expect(after.paymentReference).toBeNull();
    expect(after.paymentAttempt).toBeGreaterThan(started.paymentAttempt);
  });
});
