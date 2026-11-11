import { afterEach, describe, expect, it, vi } from 'vitest';

import type { EnvService } from '#core/config/env.service.js';

import { HttpKhaltiApi } from './khalti-http-api.js';

const SANDBOX = 'https://dev.khalti.com/api/v2/';

/** Null is no key at all, which is how a server without Khalti is set up. */
function khalti(key: string | null = 'test_secret_key') {
  const values: Record<string, string | undefined> = {
    KHALTI_SECRET_KEY: key ?? undefined,
    KHALTI_API_URL: SANDBOX,
    WEB_URL: 'https://melatickets.com',
  };

  return new HttpKhaltiApi({ get: (name: string) => values[name] } as unknown as EnvService);
}

/** Khalti answers each request with `status` and `body`; every request is kept to look at. */
function answering(status: number, body: unknown) {
  const fetch = vi.fn((_url: URL, _init: RequestInit) =>
    Promise.resolve(new Response(JSON.stringify(body), { status })),
  );

  vi.stubGlobal('fetch', fetch);

  return fetch;
}

function sent(fetch: ReturnType<typeof answering>) {
  const [url, init] = fetch.mock.calls[0] ?? [];

  return {
    url: String(url),
    headers: init?.headers as Record<string, string>,
    body: JSON.parse(init?.body as string) as unknown,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('HttpKhaltiApi', () => {
  it('is off until it has a key, as rupees are unsold until then', () => {
    expect(khalti().isConfigured).toBe(true);
    expect(khalti(null).isConfigured).toBe(false);
  });

  it('starts a payment in paisa, keyed as Khalti asks, coming back to our page', async () => {
    const fetch = answering(200, {
      pidx: 'bZQLD9wRVWo4CdESSfuSsB',
      payment_url: 'https://test-pay.khalti.com/?pidx=bZQLD9wRVWo4CdESSfuSsB',
      expires_at: '2027-03-20T18:00:00+05:45',
      expires_in: 1800,
    });

    const started = await khalti().initiate({
      returnUrl: 'https://melatickets.com/e/dhun/checkout/c1',
      amountMinor: 157_500,
      purchaseOrderId: 'c1-0-x',
      purchaseOrderName: 'Dhun Nights',
    });

    expect(started).toEqual({
      pidx: 'bZQLD9wRVWo4CdESSfuSsB',
      paymentUrl: 'https://test-pay.khalti.com/?pidx=bZQLD9wRVWo4CdESSfuSsB',
    });
    expect(sent(fetch)).toEqual({
      url: `${SANDBOX}epayment/initiate/`,
      headers: { Authorization: 'key test_secret_key', 'Content-Type': 'application/json' },
      body: {
        return_url: 'https://melatickets.com/e/dhun/checkout/c1',
        website_url: 'https://melatickets.com',
        amount: 157_500,
        purchase_order_id: 'c1-0-x',
        purchase_order_name: 'Dhun Nights',
      },
    });
  });

  it('says why Khalti refused to start one, so nothing is guessed', async () => {
    answering(400, { amount: ['Amount should be greater than Rs. 10, that is 1000 paisa.'] });

    await expect(
      khalti().initiate({
        returnUrl: 'https://melatickets.com/x',
        amountMinor: 500,
        purchaseOrderId: 'c1',
        purchaseOrderName: 'x',
      }),
    ).rejects.toThrow(/Amount should be greater/);
  });

  it('reads a completed payment, with what was taken and its transaction', async () => {
    answering(200, {
      pidx: 'p1',
      total_amount: 157_500,
      status: 'Completed',
      transaction_id: 'GFq9PFS7b2iYvL8Lir9oXe',
      fee: 0,
      refunded: false,
    });

    await expect(khalti().lookup('p1')).resolves.toEqual({
      status: 'Completed',
      totalAmountMinor: 157_500,
      transactionId: 'GFq9PFS7b2iYvL8Lir9oXe',
    });
  });

  it('reads an expired link, which Khalti answers with 400 and still describes', async () => {
    answering(400, {
      pidx: 'p1',
      total_amount: 157_500,
      status: 'Expired',
      transaction_id: null,
      fee: 0,
      refunded: false,
    });

    await expect(khalti().lookup('p1')).resolves.toMatchObject({ status: 'Expired' });
  });

  it('refuses a lookup it cannot read, rather than calling it anything', async () => {
    answering(404, { detail: 'Not found.', error_key: 'validation_error' });

    await expect(khalti().lookup('p1')).rejects.toThrow(/couldn't look up p1/);
  });

  it('refunds a whole transaction beside the ePayment API, not under it', async () => {
    const fetch = answering(200, { detail: 'Transaction refund successful.' });

    await khalti().refundAll('GFq9PFS7b2iYvL8Lir9oXe');

    expect(sent(fetch)).toMatchObject({
      url: 'https://dev.khalti.com/api/merchant-transaction/GFq9PFS7b2iYvL8Lir9oXe/refund/',
      body: {},
    });
  });

  it('asks nothing of Khalti without a key', async () => {
    const fetch = answering(200, {});

    await expect(khalti(null).lookup('p1')).rejects.toThrow(/isn't set up/);
    expect(fetch).not.toHaveBeenCalled();
  });
});
