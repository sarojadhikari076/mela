import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { EnvService } from '#core/config/env.service.js';

import {
  KHALTI_STATUSES,
  KhaltiApi,
  type KhaltiLookup,
  type NewKhaltiPayment,
} from './khalti-api.js';

/** Long enough for a slow answer from Nepal, short enough that a buyer isn't left waiting. */
const TIMEOUT_MS = 10_000;

const initiateSchema = z.object({ pidx: z.string().min(1), payment_url: z.url() });

const lookupSchema = z.object({
  status: z.enum(KHALTI_STATUSES),
  total_amount: z.number().int(),
  transaction_id: z.string().nullable(),
});

type Answer = { status: number; body: unknown };

/** Production's API; the default, `dev.khalti.com`, is the sandbox. */
const KHALTI_LIVE_HOST = 'khalti.com';

/** Khalti over HTTP, keyed with `KHALTI_SECRET_KEY`. Its API base is `KHALTI_API_URL`. */
@Injectable()
export class HttpKhaltiApi extends KhaltiApi {
  constructor(private readonly env: EnvService) {
    super();
  }

  get isConfigured(): boolean {
    return this.env.get('KHALTI_SECRET_KEY') !== undefined;
  }

  override get isLive(): boolean {
    return this.isConfigured && new URL(this.env.get('KHALTI_API_URL')).host === KHALTI_LIVE_HOST;
  }

  async initiate(payment: NewKhaltiPayment): Promise<{ pidx: string; paymentUrl: string }> {
    const { status, body } = await this.post('epayment/initiate/', {
      return_url: payment.returnUrl,
      website_url: this.env.get('WEB_URL'),
      amount: payment.amountMinor,
      purchase_order_id: payment.purchaseOrderId,
      purchase_order_name: payment.purchaseOrderName,
    });

    if (status !== 200) {
      throw new Error(`Khalti refused a payment (${String(status)}): ${JSON.stringify(body)}`);
    }

    const { pidx, payment_url: paymentUrl } = initiateSchema.parse(body);

    return { pidx, paymentUrl };
  }

  /** Khalti answers an expired or cancelled link with 400, and still says which in the body. */
  async lookup(pidx: string): Promise<KhaltiLookup> {
    const { status, body } = await this.post('epayment/lookup/', { pidx });
    const parsed = lookupSchema.safeParse(body);

    if (!parsed.success) {
      throw new Error(`Khalti couldn't look up ${pidx} (${String(status)})`);
    }

    const {
      status: state,
      total_amount: totalAmountMinor,
      transaction_id: transactionId,
    } = parsed.data;

    return { status: state, totalAmountMinor, transactionId };
  }

  /** Beside the ePayment API rather than under it: `/api/merchant-transaction/…/refund/`. */
  async refundAll(transactionId: string): Promise<void> {
    const { status, body } = await this.post(
      `/api/merchant-transaction/${encodeURIComponent(transactionId)}/refund/`,
      {},
    );

    if (status !== 200) {
      throw new Error(`Khalti refused a refund (${String(status)}): ${JSON.stringify(body)}`);
    }
  }

  private async post(path: string, payload: object): Promise<Answer> {
    const key = this.env.get('KHALTI_SECRET_KEY');

    if (key === undefined) {
      throw new Error("Khalti isn't set up on this server");
    }

    const response = await fetch(new URL(path, this.env.get('KHALTI_API_URL')), {
      method: 'POST',
      headers: { Authorization: `key ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    return { status: response.status, body: await response.json().catch(() => null) };
  }
}
