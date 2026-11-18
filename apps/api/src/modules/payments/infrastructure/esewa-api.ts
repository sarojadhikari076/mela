/**
 * What eSewa's status check says of a payment. Only `COMPLETE` means paid. `PENDING` is a form the
 * buyer has posted and may still pay, `AMBIGUOUS` one eSewa hasn't settled, and `NOT_FOUND` one
 * never posted or whose session ran out, as is `CANCELED` one eSewa reversed.
 */
export const ESEWA_STATUSES = [
  'PENDING',
  'COMPLETE',
  'FULL_REFUND',
  'PARTIAL_REFUND',
  'AMBIGUOUS',
  'NOT_FOUND',
  'CANCELED',
] as const;

export type EsewaStatus = (typeof ESEWA_STATUSES)[number];

export type NewEsewaPayment = {
  /** Ours. eSewa refuses one it has seen before, so each form needs a new one. */
  transactionUuid: string;
  amountMinor: number;
  /** Where eSewa sends the buyer once paid, adding `?data=` with what it signed. */
  successUrl: string;
  /** Where eSewa sends the buyer who didn't pay. */
  failureUrl: string;
};

/** What the buyer's browser posts to reach eSewa's page. */
export type EsewaForm = { url: string; fields: Record<string, string> };

export type EsewaPaymentCheck = {
  status: EsewaStatus;
  totalAmountMinor: number;
  /** eSewa's own reference, set once money has moved. What support looks a payment up by. */
  refId: string | null;
};

/**
 * eSewa's ePay v2, as `EsewaPayments` uses it (decision 437). There is no call to start a payment:
 * the browser posts a signed form, and the status check is the only answer trusted. eSewa has no
 * refund call either, so nothing here sends money back. The seam tests replace.
 */
export abstract class EsewaApi {
  abstract get isConfigured(): boolean;
  /** Keyed for eSewa's production form, so it takes real money. The test server is never live. */
  get isLive(): boolean {
    return false;
  }
  /** Signed here, so the amount the buyer pays is the server's. */
  abstract form(payment: NewEsewaPayment): EsewaForm;
  /** eSewa finds a payment by its id and total together; with any other total it says NOT_FOUND. */
  abstract check(transactionUuid: string, amountMinor: number): Promise<EsewaPaymentCheck>;
}
