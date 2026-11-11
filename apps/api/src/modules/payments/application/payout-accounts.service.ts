import type { CurrencyCode, OnboardingLink, PayoutAccount } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';

import { PayoutAccountNotFoundError, PayoutsNotOfferedError } from '../domain/payment-errors.js';
import { payoutStatus } from '../domain/payout-status.js';
import { stripeRegion, type StripeRegion } from '../domain/stripe-region.js';
import { PaymentAccountsRepository } from '../infrastructure/payment-accounts.repository.js';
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

  async current(): Promise<PayoutAccount> {
    const { organizationId } = this.tenant;
    const [account, currency] = await Promise.all([
      this.accounts.findByOrganization(organizationId),
      this.accounts.organizationCurrency(organizationId),
    ]);

    return {
      status: payoutStatus(account),
      detailsDue: account?.detailsDue ?? false,
      isAvailable: this.gateway.isConfigured,
      isOffered: stripeRegion(currency) !== null,
    };
  }

  /**
   * What publishing asks, which is why this reads what's stored and never calls Stripe. Whether
   * Stripe takes the event's currency is the caller's to add (`stripeRegion`), because the account
   * isn't what decides it: one opened in pounds stays active after its organisation turns to rupees.
   */
  async isActive(): Promise<boolean> {
    return (
      payoutStatus(await this.accounts.findByOrganization(this.tenant.organizationId)) === 'ACTIVE'
    );
  }

  /**
   * The same link starts onboarding and resumes it, because a link only works once. A new account
   * opens where the organisation's currency is paid out, and there is none to open for rupees. An
   * account that already exists is resumed wherever it was opened, because Stripe can't move it.
   */
  async onboardingLink(email: string): Promise<OnboardingLink> {
    const { organizationId } = this.tenant;
    const [name, currency, account] = await Promise.all([
      this.accounts.organizationName(organizationId),
      this.accounts.organizationCurrency(organizationId),
      this.accounts.findByOrganization(organizationId),
    ]);
    const stripeAccountId =
      account && !account.disconnectedAt
        ? account.stripeAccountId
        : await this.connect(
            { organizationId, name, email, replaces: account?.stripeAccountId ?? null },
            currency,
          );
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
  private async connect(
    account: Omit<NewStripeAccount, keyof StripeRegion>,
    currency: CurrencyCode,
  ): Promise<string> {
    const { organizationId, name, replaces } = account;
    const region = stripeRegion(currency);

    if (region === null) {
      throw new PayoutsNotOfferedError();
    }

    const stripeAccountId = await this.gateway.createAccount({ ...account, ...region });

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
