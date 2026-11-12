import { Injectable } from '@nestjs/common';

import { NEW_ORGANISER_HOLD, type HoldPolicy } from '../domain/ledger-balance.js';

/** How an organiser's money is held, and how far a payout may run ahead of it (decision 466). */
export type PayoutPolicy = {
  hold: HoldPolicy;
  /** Minor units a payout may take the balance below nothing by, per currency. */
  advanceLimitMinor: (currency: string) => bigint;
};

/**
 * Where payouts read an organisation's policy from. Stream B's per-organisation policy (trust
 * level, hold days, advance limits) implements it once it is on `main`; until then every
 * organiser is new and gets no advance.
 */
export abstract class PayoutPolicySource {
  abstract policyFor(organizationId: string): Promise<PayoutPolicy>;
}

@Injectable()
export class NewOrganiserPolicy extends PayoutPolicySource {
  policyFor(): Promise<PayoutPolicy> {
    return Promise.resolve({ hold: NEW_ORGANISER_HOLD, advanceLimitMinor: () => 0n });
  }
}
