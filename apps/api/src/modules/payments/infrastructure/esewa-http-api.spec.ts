import { afterEach, describe, expect, it, vi } from 'vitest';

import type { EnvService } from '#core/config/env.service.js';

import { HttpEsewaApi } from './esewa-http-api.js';

const FORM_URL = 'https://rc-epay.esewa.com.np/api/epay/main/v2/form';
const STATUS_URL = 'https://rc.esewa.com.np/api/epay/transaction/status/';
/** eSewa's published test merchant. */
const TEST_SECRET = '8gBm/:&EnhH.1/q';

/** Null is no key at all, which is how a server without eSewa is set up. */
function esewa(secret: string | null = TEST_SECRET) {
  const values: Record<string, string | undefined> = {
    ESEWA_PRODUCT_CODE: 'EPAYTEST',
    ESEWA_SECRET_KEY: secret ?? undefined,
    ESEWA_FORM_URL: FORM_URL,
    ESEWA_STATUS_URL: STATUS_URL,
  };

  return new HttpEsewaApi({ get: (name: string) => values[name] } as unknown as EnvService);
}

function answering(status: number, body: unknown) {
  const fetch = vi.fn((_url: URL, _init?: RequestInit) =>
    Promise.resolve(new Response(JSON.stringify(body), { status })),
  );

  vi.stubGlobal('fetch', fetch);

  return fetch;
}

const PAYMENT = {
  transactionUuid: '11-201-13',
  amountMinor: 10_000,
  successUrl: 'https://melatickets.com/e/dhun/checkout/c1',
  failureUrl: 'https://melatickets.com/e/dhun/checkout/c1?payment=failed',
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('HttpEsewaApi', () => {
  it('is off until it has a key, as rupees through eSewa are unsold until then', () => {
    expect(esewa().isConfigured).toBe(true);
    expect(esewa(null).isConfigured).toBe(false);
  });

  it('signs the total, the id and the merchant, in that order, as eSewa checks them', () => {
    // Checked against eSewa's test server, which turns away any other signature with 400.
    expect(esewa().form(PAYMENT)).toEqual({
      url: FORM_URL,
      fields: {
        amount: '100',
        tax_amount: '0',
        total_amount: '100',
        transaction_uuid: '11-201-13',
        product_code: 'EPAYTEST',
        product_service_charge: '0',
        product_delivery_charge: '0',
        success_url: PAYMENT.successUrl,
        failure_url: PAYMENT.failureUrl,
        signed_field_names: 'total_amount,transaction_uuid,product_code',
        signature: '5DZywcrTKD0gia/rsSMcrRHmJl+4Tbol6S+lWgdJ94E=',
      },
    });
  });

  it('writes rupees with their paisa only when there are some', () => {
    const fields = (amountMinor: number) => esewa().form({ ...PAYMENT, amountMinor }).fields;

    expect(fields(157_500)).toMatchObject({ amount: '1575', total_amount: '1575' });
    expect(fields(157_550)).toMatchObject({ total_amount: '1575.50' });
    expect(fields(157_505)).toMatchObject({ total_amount: '1575.05' });
  });

  it('asks for a payment by its id and total, and reads what was taken in paisa', async () => {
    const fetch = answering(200, {
      product_code: 'EPAYTEST',
      transaction_uuid: '11-201-13',
      total_amount: 1575.5,
      status: 'COMPLETE',
      ref_id: '0007G36',
    });

    await expect(esewa().check('11-201-13', 157_550)).resolves.toEqual({
      status: 'COMPLETE',
      totalAmountMinor: 157_550,
      refId: '0007G36',
    });
    expect(String(fetch.mock.calls[0]?.[0])).toBe(
      `${STATUS_URL}?product_code=EPAYTEST&total_amount=1575.50&transaction_uuid=11-201-13`,
    );
  });

  it('refuses an answer it cannot read, such as eSewa being down', async () => {
    answering(200, { code: 0, error_message: 'Service is currently unavailable' });

    await expect(esewa().check('11-201-13', 10_000)).rejects.toThrow(/currently unavailable/);
  });

  it('asks nothing of eSewa without a key', async () => {
    const fetch = answering(200, {});

    expect(() => esewa(null).form(PAYMENT)).toThrow(/isn't set up/);
    await expect(esewa(null).check('11-201-13', 10_000)).rejects.toThrow(/isn't set up/);
    expect(fetch).not.toHaveBeenCalled();
  });
});
