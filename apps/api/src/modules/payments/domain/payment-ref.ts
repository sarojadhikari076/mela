import { PAYMENT_PROVIDERS, type PaymentProviderId, type PaymentSummary } from '@mela/contracts';

/**
 * Where a payment is: which provider took it, its id there, and the account the money landed in,
 * which is the organiser's own Stripe account, or null where Mela collects (decision 427). Kept on
 * the checkout and the order, so whatever reads it later asks the same place (decision 434).
 */
export type PaymentRef = {
  provider: PaymentProviderId;
  reference: string;
  accountId: string | null;
};

/** The three columns a checkout and an order keep a payment in. */
export type StoredPayment = {
  paymentProvider: string | null;
  paymentReference: string | null;
  paymentAccountId: string | null;
};

/**
 * The payment a row records, or null when it has none, as a free order or a checkout not yet at
 * payment. A provider the code doesn't know is broken data, so it throws rather than guessing.
 */
export function storedPayment(row: StoredPayment): PaymentRef | null {
  const { paymentProvider, paymentReference, paymentAccountId } = row;

  if (paymentProvider === null || paymentReference === null) {
    return null;
  }

  const provider = PAYMENT_PROVIDERS.find((known) => known === paymentProvider);

  if (provider === undefined) {
    throw new RangeError(`Unknown payment provider "${paymentProvider}"`);
  }

  return { provider, reference: paymentReference, accountId: paymentAccountId };
}

/** What support sees of a row's payment: who took it and their id for it, never the account. */
export function paymentSummaryOf(row: StoredPayment): PaymentSummary | null {
  const payment = storedPayment(row);

  return payment && { provider: payment.provider, reference: payment.reference };
}

/**
 * Where a payment is held, as one value: its provider and the account. A report about a payment,
 * such as a refund webhook, changes something only when it names the same place.
 */
export function placeOf({ provider, accountId }: PaymentRef): string {
  return `${provider}/${accountId ?? 'mela'}`;
}

/** The columns to write for a payment, or to clear when there is none. */
export function toStoredPayment(payment: PaymentRef | null): StoredPayment {
  return {
    paymentProvider: payment?.provider ?? null,
    paymentReference: payment?.reference ?? null,
    paymentAccountId: payment?.accountId ?? null,
  };
}
