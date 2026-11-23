import type { CheckoutView } from '@mela/contracts';

/** What the checkout screen shows, read from the server's own status, in this order. */
export type CheckoutStage =
  'missing' | 'unreachable' | 'loading' | 'done' | 'refunded' | 'ended' | 'closed' | 'open';

/** What the phone knows of the checkout besides its answer. */
type StageArgs = { hasToken: boolean; isError: boolean; isRefused: boolean };

export function stageOf(
  checkout: CheckoutView | undefined,
  { hasToken, isError, isRefused }: StageArgs,
): CheckoutStage {
  if (!hasToken || isRefused) {
    return 'missing';
  }

  if (checkout === undefined) {
    return isError ? 'unreachable' : 'loading';
  }

  switch (checkout.status) {
    case 'COMPLETED':
      return checkout.orderCode === null ? 'loading' : 'done';
    case 'REFUNDED':
      return 'refunded';
    case 'EXPIRED':
      return 'ended';
    case 'OPEN':
      return 'open';
    case 'CANCELLED':
      return 'closed';
  }
}
