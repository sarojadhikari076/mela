import type { PayoutStatus } from '@ticketpulse/contracts';

export type StripeAccountState = {
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  detailsDue: boolean;
};

/** Both capabilities, because taking money that can never reach the organiser helps nobody. */
export function payoutStatus(state: StripeAccountState | null): PayoutStatus {
  if (!state) {
    return 'NOT_CONNECTED';
  }

  if (state.chargesEnabled && state.payoutsEnabled) {
    return 'ACTIVE';
  }

  return state.detailsDue ? 'ACTION_NEEDED' : 'IN_REVIEW';
}
