import Stripe from 'stripe';
import { describe, expect, it } from 'vitest';

import type { EnvService } from '../../../core/config/env.service.js';
import {
  PaymentsNotConfiguredError,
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
