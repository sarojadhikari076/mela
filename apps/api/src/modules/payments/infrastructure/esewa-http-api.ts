import { createHmac } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { EnvService } from '#core/config/env.service.js';

import {
  ESEWA_STATUSES,
  EsewaApi,
  type EsewaForm,
  type EsewaPaymentCheck,
  type NewEsewaPayment,
} from './esewa-api.js';

/** Long enough for a slow answer from Nepal, short enough that a buyer isn't left waiting. */
const TIMEOUT_MS = 10_000;

/** eSewa checks these, in this order, against the signature. */
const SIGNED_FIELDS = ['total_amount', 'transaction_uuid', 'product_code'] as const;

const checkSchema = z.object({
  status: z.enum(ESEWA_STATUSES),
  // A number such as 1575.5, which is rupees.
  total_amount: z.union([z.number(), z.string()]).transform(Number),
  ref_id: z.string().nullable(),
});

/**
 * Rupees as eSewa reads them: whole when there are no paisa, with two places when there are. The
 * same string is signed and later asked about, so it is made in one place, without floats.
 */
function rupees(amountMinor: number): string {
  const paisa = amountMinor % 100;
  const whole = String((amountMinor - paisa) / 100);

  return paisa === 0 ? whole : `${whole}.${String(paisa).padStart(2, '0')}`;
}

/** Production's form; the default, `rc-epay.esewa.com.np`, is the test server. */
const ESEWA_LIVE_HOST = 'epay.esewa.com.np';

/** eSewa's ePay v2 over HTTP, as `ESEWA_PRODUCT_CODE`, signing with `ESEWA_SECRET_KEY`. */
@Injectable()
export class HttpEsewaApi extends EsewaApi {
  constructor(private readonly env: EnvService) {
    super();
  }

  get isConfigured(): boolean {
    return (
      this.env.get('ESEWA_PRODUCT_CODE') !== undefined &&
      this.env.get('ESEWA_SECRET_KEY') !== undefined
    );
  }

  override get isLive(): boolean {
    return this.isConfigured && new URL(this.env.get('ESEWA_FORM_URL')).host === ESEWA_LIVE_HOST;
  }

  form({ transactionUuid, amountMinor, successUrl, failureUrl }: NewEsewaPayment): EsewaForm {
    const { productCode, secretKey } = this.keys();
    const total = rupees(amountMinor);
    const fields: Record<string, string> = {
      amount: total,
      tax_amount: '0',
      total_amount: total,
      transaction_uuid: transactionUuid,
      product_code: productCode,
      product_service_charge: '0',
      product_delivery_charge: '0',
      success_url: successUrl,
      failure_url: failureUrl,
      signed_field_names: SIGNED_FIELDS.join(','),
    };
    const message = SIGNED_FIELDS.map((name) => `${name}=${fields[name] ?? ''}`).join(',');

    fields.signature = createHmac('sha256', secretKey).update(message).digest('base64');

    return { url: this.env.get('ESEWA_FORM_URL'), fields };
  }

  async check(transactionUuid: string, amountMinor: number): Promise<EsewaPaymentCheck> {
    const { productCode } = this.keys();
    const url = new URL(this.env.get('ESEWA_STATUS_URL'));

    url.search = new URLSearchParams({
      product_code: productCode,
      total_amount: rupees(amountMinor),
      transaction_uuid: transactionUuid,
    }).toString();

    const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    const body: unknown = await response.json().catch(() => null);
    const parsed = checkSchema.safeParse(body);

    // eSewa answers trouble on its side with `{ code, error_message }`, often with a 200.
    if (!parsed.success) {
      throw new Error(
        `eSewa couldn't check ${transactionUuid} (${String(response.status)}): ${JSON.stringify(body)}`,
      );
    }

    const { status, total_amount: total, ref_id: refId } = parsed.data;

    return { status, totalAmountMinor: Math.round(total * 100), refId };
  }

  private keys(): { productCode: string; secretKey: string } {
    const productCode = this.env.get('ESEWA_PRODUCT_CODE');
    const secretKey = this.env.get('ESEWA_SECRET_KEY');

    if (productCode === undefined || secretKey === undefined) {
      throw new Error("eSewa isn't set up on this server");
    }

    return { productCode, secretKey };
  }
}
