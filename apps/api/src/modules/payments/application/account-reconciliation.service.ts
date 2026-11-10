import { Injectable, Logger } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import { AuditLog, SYSTEM_ACTOR } from '#core/audit/audit-log.js';
import { EnvService } from '#core/config/env.service.js';

import { walletDomain } from '../domain/wallet-domain.js';
import { PaymentAccountsRepository } from '../infrastructure/payment-accounts.repository.js';
import { PaymentGateway } from '../infrastructure/payment-gateway.js';

import { PayoutAccountWriter } from './payout-account-writer.service.js';

/**
 * Stripe's word on a connected account, saved and recorded as Mela. The webhook calls this
 * for one account, and the hourly run for all of them, so a missed webhook is caught within the hour.
 */
@Injectable()
export class AccountReconciliation {
  private readonly logger = new Logger(AccountReconciliation.name);
  private readonly walletDomain: string | null;

  constructor(
    private readonly cls: ClsService,
    private readonly audit: AuditLog,
    private readonly accounts: PaymentAccountsRepository,
    private readonly writer: PayoutAccountWriter,
    private readonly gateway: PaymentGateway,
    env: EnvService,
  ) {
    this.walletDomain = walletDomain(env.get('WEB_URL'), env.get('STRIPE_WALLET_DOMAIN'));
  }

  async run(): Promise<void> {
    // Locally with no Stripe key, there's nobody to ask.
    if (!this.gateway.isConfigured) {
      return;
    }

    for (const stripeAccountId of await this.accounts.allStripeAccountIds()) {
      try {
        await this.refresh(stripeAccountId);
      } catch (error) {
        this.logger.warn({ stripeAccountId, err: error }, 'Could not refresh a connected account');
      }
    }
  }

  /** False for an account nobody has, which doc 07 says must change nothing. */
  async refresh(stripeAccountId: string): Promise<boolean> {
    const account = await this.accounts.findByStripeAccount(stripeAccountId);

    if (!account) {
      return false;
    }

    // Stripe refuses to show an account that's gone, and nothing it says can bring it back.
    if (account.disconnectedAt) {
      return true;
    }

    const state = await this.gateway.retrieveAccount(stripeAccountId);
    const name = await this.accounts.organizationName(account.organizationId);

    await this.cls.run(async () => {
      this.audit.enter(SYSTEM_ACTOR);
      await this.writer.applyState(stripeAccountId, name, state);
    });

    if (state.chargesEnabled && this.walletDomain && account.walletDomain !== this.walletDomain) {
      await this.registerWalletDomain(stripeAccountId, this.walletDomain);
    }

    return true;
  }

  /** Final for this account. The organisation connects a new one from Settings. */
  async disconnect(stripeAccountId: string, at: Date): Promise<boolean> {
    const account = await this.accounts.findByStripeAccount(stripeAccountId);

    if (!account) {
      return false;
    }

    const name = await this.accounts.organizationName(account.organizationId);

    await this.cls.run(async () => {
      this.audit.enter(SYSTEM_ACTOR);
      await this.writer.disconnect(stripeAccountId, name, at);
    });
    this.logger.warn({ stripeAccountId }, 'A connected account left Stripe or Mela');

    return true;
  }

  /** A failure only hides the wallet buttons, so it waits for the next run rather than failing this. */
  private async registerWalletDomain(stripeAccountId: string, domain: string): Promise<void> {
    try {
      if (await this.gateway.registerWalletDomain(stripeAccountId, domain)) {
        await this.accounts.saveWalletDomain(stripeAccountId, domain);
      } else {
        this.logger.warn({ stripeAccountId, domain }, 'Stripe has the wallet domain, inactive');
      }
    } catch (error) {
      this.logger.warn(
        { stripeAccountId, domain, err: error },
        'Could not register the wallet domain',
      );
    }
  }
}
