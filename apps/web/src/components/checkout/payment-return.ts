/** What a payment the buyer has just come back from says, before the API is asked to confirm it. */
export type PaymentReturn = 'AWAITING' | 'DECLINED' | 'LEFT' | null;

/** The address's query, as `useSearchParams` and `URLSearchParams` both give it. */
type PaymentReturnArgs = { get: (name: string) => string | null };

/**
 * Read from the address a provider sends the buyer back to: Stripe adds `redirect_status`, Khalti
 * adds `pidx` and its own `status` (decision 436), and eSewa adds `data` to the address for a paid
 * payment and nothing to ours for an unpaid one, `?payment=failed` (decision 437). It only decides
 * what to show while the API is asked; a payment is never treated as made because the address says
 * so.
 *
 * The value counts, not its presence. A refusal or a cancellation must not enter the confirmation
 * poll, which waits for the checkout to leave `OPEN` and never would: the buyer would be told their
 * tickets are on their way, with no way back to paying. A status this doesn't know is left to the
 * API, which asks the provider.
 */
export function paymentReturn(params: PaymentReturnArgs): PaymentReturn {
  const stripe = params.get('redirect_status');

  if (stripe !== null) {
    return stripe === 'failed' ? 'DECLINED' : 'AWAITING';
  }

  // eSewa may add its own `?data=` even to this one, which then reads as part of the value.
  if (params.get('payment')?.startsWith('failed')) {
    return 'LEFT';
  }

  if (params.get('data') !== null) {
    return 'AWAITING';
  }

  if (params.get('pidx') === null) {
    return null;
  }

  const khalti = params.get('status');

  return khalti === 'User canceled' || khalti === 'Expired' ? 'LEFT' : 'AWAITING';
}
