import { Injectable, Logger } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import { AuditLog, SYSTEM_ACTOR } from '../../../core/audit/audit-log.js';
import { PaymentAccountsRepository } from '../infrastructure/payment-accounts.repository.js';
import { PaymentGateway } from '../infrastructure/payment-gateway.js';

/**
 * Stripe's word on a connected account, saved and recorded as TicketPulse. The webhook calls this
 * for one account, and the hourly run for all of them, so a missed webhook is caught within the hour.
 */
@Injectable()
export class AccountReconciliation {
  private readonly logger = new Logger(AccountReconciliation.name);

  constructor(
    private readonly cls: ClsService,
    private readonly audit: AuditLog,
    private readonly accounts: PaymentAccountsRepository,
    private readonly gateway: PaymentGateway,
  ) {}

  async run(): Promise<void> {
    // Locally with no Stripe key, there's nobody to ask.
    if (!this.gateway.isConfigured) {
      return;
    }

    for (const stripeAccountId of await this.accounts.allStripeAccountIds()) {
      try {
        await this.refresh(stripeAccountId);
      } catch (error) {
        this.logger.warn({ stripeAccountId, error }, 'Could not refresh a connected account');
      }
    }
  }

  /** False for an account nobody has, which doc 07 says must change nothing. */
  async refresh(stripeAccountId: string): Promise<boolean> {
    const account = await this.accounts.findByStripeAccount(stripeAccountId);

    if (!account) {
      return false;
    }

    const state = await this.gateway.retrieveAccount(stripeAccountId);
    const name = await this.accounts.organizationName(account.organizationId);

    await this.cls.run(async () => {
      this.audit.enter(SYSTEM_ACTOR);
      await this.accounts.applyState(stripeAccountId, name, state);
    });

    return true;
  }
}
