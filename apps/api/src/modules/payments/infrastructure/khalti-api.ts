/**
 * What Khalti says of a payment link. Only `Completed` means paid (Khalti's own rule); `Pending`
 * means hold and ask again; `Expired` and `User canceled` mean the link can never be paid.
 */
export const KHALTI_STATUSES = [
  'Initiated',
  'Pending',
  'Completed',
  'Refunded',
  'Partially Refunded',
  'Expired',
  'User canceled',
] as const;

export type KhaltiStatus = (typeof KHALTI_STATUSES)[number];

export type NewKhaltiPayment = {
  /** Where Khalti sends the buyer back, with `?pidx&status` added. */
  returnUrl: string;
  amountMinor: number;
  /** Ours. Khalti asks for one per payment link. */
  purchaseOrderId: string;
  purchaseOrderName: string;
};

export type KhaltiLookup = {
  status: KhaltiStatus;
  totalAmountMinor: number;
  /** Set once money has moved. What a refund names. */
  transactionId: string | null;
};

/**
 * Khalti's ePayment API (KPG-2), as `KhaltiPayments` uses it (decision 436). The seam tests
 * replace, so they never reach Khalti.
 */
export abstract class KhaltiApi {
  abstract get isConfigured(): boolean;
  /** Keyed for Khalti's production API, so it takes real money. A sandbox is never live. */
  get isLive(): boolean {
    return false;
  }
  abstract initiate(payment: NewKhaltiPayment): Promise<{ pidx: string; paymentUrl: string }>;
  abstract lookup(pidx: string): Promise<KhaltiLookup>;
  /** All of a completed transaction back. Khalti refunds a transaction once, so this can't twice. */
  abstract refundAll(transactionId: string): Promise<void>;
}
