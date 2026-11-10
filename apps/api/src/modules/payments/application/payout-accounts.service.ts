import type { OnboardingLink, PayoutAccount } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';

import { PayoutAccountNotFoundError } from '../domain/payment-errors.js';
import { payoutStatus } from '../domain/payout-status.js';
import {
  PaymentAccountsRepository,
  type PaymentAccountRecord,
} from '../infrastructure/payment-accounts.repository.js';
import { PaymentGateway, type NewStripeAccount } from '../infrastructure/payment-gateway.js';

import { PayoutAccountWriter } from './payout-account-writer.service.js';

@Injectable()
export class PayoutAccountsService {
  constructor(
    private readonly accounts: PaymentAccountsRepository,
    private readonly writer: PayoutAccountWriter,
    private readonly gateway: PaymentGateway,
    private readonly tenant: TenantContext,
    private readonly env: EnvService,
  ) {}

  private view(account: PaymentAccountRecord | null): PayoutAccount {
    return {
      status: payoutStatus(account),
      detailsDue: account?.detailsDue ?? false,
      isAvailable: this.gateway.isConfigured,
    };
  }

  async current(): Promise<PayoutAccount> {
    return this.view(await this.accounts.findByOrganization(this.tenant.organizationId));
  }

  /** What publishing asks, which is why this reads what's stored and never calls Stripe. */
  async isActive(): Promise<boolean> {
    return (await this.current()).status === 'ACTIVE';
  }

  /** The same link starts onboarding and resumes it, because a link only works once. */
  async onboardingLink(email: string): Promise<OnboardingLink> {
    const { organizationId } = this.tenant;
    const name = await this.accounts.organizationName(organizationId);
    const account = await this.accounts.findByOrganization(organizationId);
    const stripeAccountId =
      account && !account.disconnectedAt
        ? account.stripeAccountId
        : await this.connect({
            organizationId,
            name,
            email,
            replaces: account?.stripeAccountId ?? null,
          });
    const settings = `${this.env.get('DASHBOARD_URL')}/settings`;

    return {
      url: await this.gateway.createOnboardingLink(stripeAccountId, {
        returnUrl: `${settings}?stripe=returned`,
        refreshUrl: `${settings}?stripe=expired`,
      }),
    };
  }

  /**
   * A disconnected organisation gets a new account in place of the old one. Parallel clicks
   * share one idempotency key, so Stripe makes one account and answers the rest with it.
   */
  private async connect(account: NewStripeAccount): Promise<string> {
    const { organizationId, name, replaces } = account;
    const stripeAccountId = await this.gateway.createAccount(account);

    if (replaces !== null) {
      await this.writer.reconnect(organizationId, name, stripeAccountId);
    } else {
      await this.writer.connect(organizationId, name, stripeAccountId);
    }

    const kept = await this.accounts.findByOrganization(organizationId);

    return kept?.stripeAccountId ?? stripeAccountId;
  }

  /** For the return from Stripe, which can arrive before the webhook, or locally with none. */
  async refresh(): Promise<PayoutAccount> {
    const { organizationId } = this.tenant;
    const account = await this.accounts.findByOrganization(organizationId);

    if (!account) {
      throw new PayoutAccountNotFoundError();
    }

    // Stripe won't show a closed account, and its last state is final.
    if (account.disconnectedAt) {
      return this.current();
    }

    await this.writer.applyState(
      account.stripeAccountId,
      await this.accounts.organizationName(organizationId),
      await this.gateway.retrieveAccount(account.stripeAccountId),
    );

    return this.current();
  }
}
