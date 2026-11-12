import { toCurrencyCode } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { OrganizationPolicies } from '../../platform-settings/index.js';
import type { HoldPolicy } from '../domain/ledger-balance.js';

/** How an organiser's money is held, and how far a payout may run ahead of it (decision 466). */
export type PayoutPolicy = {
  hold: HoldPolicy;
  /** Minor units a payout may take the balance below nothing by, per currency. */
  advanceLimitMinor: (currency: string) => bigint;
};

/** Where payouts read an organisation's policy from, so tests and the worker can bind their own. */
export abstract class PayoutPolicySource {
  abstract policyFor(organizationId: string): Promise<PayoutPolicy>;
}

/**
 * The organisation's terms with Mela (decision 491): a new organiser's money waits until its
 * event has ended plus the hold, since nobody yet knows the show will happen; an organiser Mela
 * knows waits from the payment. Only a trusted one may be advanced money, up to its limit in each
 * currency, which later sales repay.
 */
@Injectable()
export class OrganisationPayoutPolicy extends PayoutPolicySource {
  constructor(private readonly policies: OrganizationPolicies) {
    super();
  }

  async policyFor(organizationId: string): Promise<PayoutPolicy> {
    const [policy, days] = await Promise.all([
      this.policies.policyFor(organizationId),
      this.policies.payoutHoldDaysFor(organizationId),
    ]);

    return {
      hold: { basis: policy.trustLevel === 'NEW' ? 'EVENT_END' : 'PAYMENT', days },
      advanceLimitMinor: (currency) =>
        policy.trustLevel === 'TRUSTED'
          ? BigInt(policy.advanceLimits[toCurrencyCode(currency)] ?? 0)
          : 0n,
    };
  }
}
