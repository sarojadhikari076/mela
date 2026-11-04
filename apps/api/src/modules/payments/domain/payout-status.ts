import type { PayoutStatus } from '@ticketpulse/contracts';

export type StripeAccountState = {
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  detailsDue: boolean;
};

/** What we keep, which adds whether the organiser has left Stripe to what Stripe tells us. */
export type StoredAccountState = StripeAccountState & { disconnectedAt?: Date | null };

/** Both capabilities, because taking money that can never reach the organiser helps nobody. */
export function payoutStatus(state: StoredAccountState | null): PayoutStatus {
  if (!state) {
    return 'NOT_CONNECTED';
  }

  if (state.disconnectedAt) {
    return 'DISCONNECTED';
  }

  if (state.chargesEnabled && state.payoutsEnabled) {
    return 'ACTIVE';
  }

  return state.detailsDue ? 'ACTION_NEEDED' : 'IN_REVIEW';
}
