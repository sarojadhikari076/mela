import Stripe from 'stripe';
import { describe, expect, it, vi } from 'vitest';

import type { EnvService } from '#core/config/env.service.js';

import {
  PaymentsNotConfiguredError,
  RefundRefusedError,
  WebhookSignatureInvalidError,
} from '../domain/payment-errors.js';

import { StripeGateway, toAccountState } from './stripe-gateway.js';

const SECRET = 'whsec_unit_test';

function gateway(values: Record<string, string | undefined>) {
  return new StripeGateway({ get: (key: string) => values[key] } as unknown as EnvService);
}

const configured = () =>
  gateway({ STRIPE_SECRET_KEY: 'sk_test_unit', STRIPE_WEBHOOK_SECRET: SECRET });

const body = JSON.stringify({
  id: 'evt_test_1',
  object: 'v2.core.event',
  type: 'v2.core.account[requirements].updated',
  created: '2027-01-01T00:00:00.000Z',
  livemode: false,
  context: 'acct_test_1',
  related_object: {
    id: 'acct_test_1',
    type: 'v2.core.account',
    url: '/v2/core/accounts/acct_test_1',
  },
});

function sign(payload: string, secret = SECRET) {
  return Stripe.webhooks.generateTestHeaderString({ payload, secret });
}

describe('StripeGateway', () => {
  it('reads a signed thin event', () => {
    expect(configured().verifyWebhook(Buffer.from(body), sign(body))).toEqual({
      id: 'evt_test_1',
      type: 'v2.core.account[requirements].updated',
      accountId: 'acct_test_1',
      objectId: null,
    });
  });

  it.each([
    ['a wrong secret', body, sign(body, 'whsec_someone_else')],
    ['a changed body', body.replace('acct_test_1', 'acct_test_2'), sign(body)],
    ['no real signature', body, 'nonsense'],
  ])('refuses %s', (_name, payload, signature) => {
    expect(() => configured().verifyWebhook(Buffer.from(payload), signature)).toThrow(
      WebhookSignatureInvalidError,
    );
  });

  it('reads a signed snapshot event from a connected account', () => {
    const payload = JSON.stringify({
      id: 'evt_test_2',
      object: 'event',
      type: 'payment_intent.succeeded',
      account: 'acct_test_1',
      data: { object: { id: 'pi_test_1', object: 'payment_intent' } },
    });

    expect(configured().verifyWebhook(Buffer.from(payload), sign(payload))).toEqual({
      id: 'evt_test_2',
      type: 'payment_intent.succeeded',
      accountId: 'acct_test_1',
      objectId: 'pi_test_1',
    });
    expect(() => configured().verifyWebhook(Buffer.from(payload), sign(`${payload} `))).toThrow(
      WebhookSignatureInvalidError,
    );
  });

  it('checks each kind of event against its own secret', () => {
    const split = gateway({
      STRIPE_SECRET_KEY: 'sk_test_unit',
      STRIPE_WEBHOOK_SECRET: SECRET,
      STRIPE_ACCOUNT_WEBHOOK_SECRET: 'whsec_accounts',
    });

    expect(split.verifyWebhook(Buffer.from(body), sign(body, 'whsec_accounts')).id).toBe(
      'evt_test_1',
    );
    expect(() => split.verifyWebhook(Buffer.from(body), sign(body))).toThrow(
      WebhookSignatureInvalidError,
    );
  });

  it('says so when it has no keys', async () => {
    const empty = gateway({});

    expect(empty.isConfigured).toBe(false);
    await expect(empty.retrieveAccount('acct_1')).rejects.toThrow(PaymentsNotConfiguredError);
    expect(() => empty.verifyWebhook(Buffer.from(body), sign(body))).toThrow(
      PaymentsNotConfiguredError,
    );
  });
});

type RequestOptions = { idempotencyKey: string };

describe('createAccount', () => {
  const account = {
    organizationId: 'org-1',
    name: 'Riverside',
    email: 'a@example.com',
    country: 'gb',
    currency: 'gbp',
  } as const;

  /** A configured gateway whose Stripe records what each account was asked for, and under what key. */
  function recording() {
    const made = configured();
    const asked: { body: unknown; key: string }[] = [];

    vi.spyOn(made as unknown as { stripe: unknown }, 'stripe', 'get').mockReturnValue({
      v2: {
        core: {
          accounts: {
            create: (body: unknown, { idempotencyKey }: RequestOptions) => {
              asked.push({ body, key: idempotencyKey });

              return Promise.resolve({ id: 'acct_new' });
            },
          },
        },
      },
    });

    return { made, asked };
  }

  it('asks under a new key when it replaces a closed account', async () => {
    const { made, asked } = recording();

    await made.createAccount({ ...account, replaces: null });
    await made.createAccount({ ...account, replaces: null });
    await made.createAccount({ ...account, replaces: 'acct_closed' });

    const keys = asked.map(({ key }) => key);

    // The same key twice is what stops a double click making two accounts.
    expect(keys[0]).toBe(keys[1]);
    expect(keys[2]).not.toBe(keys[0]);
  });

  it('opens the account in the country, and settling in the currency, it is asked for', async () => {
    const { made, asked } = recording();

    await made.createAccount({ ...account, replaces: null, country: 'au', currency: 'aud' });

    expect(asked[0]?.body).toMatchObject({
      identity: { country: 'au' },
      defaults: { currency: 'aud' },
    });
  });
});

describe('retrievePayment', () => {
  function answering(latestCharge: unknown) {
    const made = configured();
    const asked: unknown[] = [];

    vi.spyOn(made as unknown as { stripe: unknown }, 'stripe', 'get').mockReturnValue({
      paymentIntents: {
        retrieve: (_id: string, params: unknown) => {
          asked.push(params);

          return Promise.resolve({
            id: 'pi_1',
            status: 'succeeded',
            amount: 4130,
            metadata: { checkoutId: 'checkout-1' },
            latest_charge: latestCharge,
          });
        },
      },
    });

    return { made, asked };
  }

  it('reads what has been given back from the payment’s charge', async () => {
    const { made, asked } = answering({ id: 'ch_1', amount_refunded: 4130 });

    expect(await made.retrievePayment('acct_1', 'pi_1')).toEqual({
      id: 'pi_1',
      status: 'succeeded',
      amountMinor: 4130,
      refundedMinor: 4130,
      checkoutId: 'checkout-1',
    });
    expect(asked).toEqual([{ expand: ['latest_charge'] }]);
  });

  it.each([
    ['no charge yet', null],
    ['a charge Stripe did not expand', 'ch_1'],
  ])('reads %s as nothing given back', async (_name, latestCharge) => {
    const { made } = answering(latestCharge);

    expect((await made.retrievePayment('acct_1', 'pi_1')).refundedMinor).toBe(0);
  });
});

describe('createRefund', () => {
  const refund = {
    refundId: 'refund-1',
    accountId: 'acct_test_1',
    paymentIntentId: 'pi_test_1',
    amountMinor: 500,
    refundApplicationFee: true,
    reason: null,
  };

  /** A gateway whose Stripe client fails every refund with `error`. */
  function failingWith(error: Error) {
    const made = configured();

    vi.spyOn(made as unknown as { stripe: unknown }, 'stripe', 'get').mockReturnValue({
      refunds: { create: () => Promise.reject(error) },
    });

    return made;
  }

  it.each([
    ['a request Stripe refuses', new Stripe.errors.StripeInvalidRequestError({ message: 'No' })],
    [
      'an account that has disconnected',
      new Stripe.errors.StripePermissionError({ message: 'No' }),
    ],
  ])('treats %s as final, so nothing sends it again', async (_name, error) => {
    await expect(failingWith(error).createRefund(refund)).rejects.toBeInstanceOf(
      RefundRefusedError,
    );
  });

  it('leaves anything else to be tried again', async () => {
    const down = new Stripe.errors.StripeConnectionError({ message: 'Unreachable' });

    await expect(failingWith(down).createRefund(refund)).rejects.toBe(down);
  });
});

describe('toAccountState', () => {
  const account = (card: string, payouts: string, entries: string[] = []) =>
    ({
      configuration: {
        merchant: {
          capabilities: {
            card_payments: { status: card },
            stripe_balance: { payouts: { status: payouts } },
          },
        },
      },
      requirements: {
        entries: entries.map((status) => ({ minimum_deadline: { status } })),
      },
    }) as unknown as Parameters<typeof toAccountState>[0];

  it('needs each capability to be active', () => {
    expect(toAccountState(account('active', 'pending'))).toEqual({
      chargesEnabled: true,
      payoutsEnabled: false,
      detailsDue: false,
    });
  });

  it.each([
    ['currently_due', true],
    ['past_due', true],
    ['eventually_due', false],
  ])('treats a requirement that is %s as due: %s', (status, detailsDue) => {
    expect(toAccountState(account('active', 'active', [status])).detailsDue).toBe(detailsDue);
  });

  it('reads an account Stripe says nothing about as nothing enabled', () => {
    expect(toAccountState({ configuration: null, requirements: null } as never)).toEqual({
      chargesEnabled: false,
      payoutsEnabled: false,
      detailsDue: false,
    });
  });
});
