import { isUuid } from '@mela/contracts';
import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import { EnvService } from '#core/config/env.service.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { CheckoutClosedError, CheckoutNotFoundError } from '../domain/checkout-errors.js';
import { signCheckout, verifyCheckout } from '../domain/checkout-token.js';
import {
  CheckoutsRepository,
  type CheckoutRecord,
} from '../infrastructure/checkouts.repository.js';

/**
 * How a buyer's request reaches their own checkout and nothing else. A buyer has no account, so
 * the signed token in the link is the whole of their authority: nothing runs until it matches, and
 * then the work runs inside that checkout's organisation so the tenant client can scope its reads.
 *
 * Shared by the services that act on a checkout, so there is one answer to "may this request touch
 * this checkout, and is it still open?".
 */
@Injectable()
export class CheckoutAccess {
  constructor(
    private readonly checkouts: CheckoutsRepository,
    private readonly tenant: TenantContext,
    private readonly cls: ClsService,
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  private get secret(): string {
    return this.env.get('BETTER_AUTH_SECRET');
  }

  /** The token a buyer's link carries, which is the only thing that opens their checkout again. */
  tokenFor(id: string): string {
    return signCheckout(id, this.secret);
  }

  /** The token is checked before the database is asked, so an id alone reaches nothing. */
  async open<Result>(
    id: string,
    token: string | undefined,
    work: (record: CheckoutRecord) => Promise<Result>,
  ): Promise<Result> {
    const isSigned = isUuid(id) && token !== undefined && verifyCheckout(id, token, this.secret);
    const record = isSigned ? await this.checkouts.find(id) : null;

    if (!record) {
      throw new CheckoutNotFoundError();
    }

    return this.cls.run(() => {
      this.tenant.enter(record.organizationId);

      return work(record);
    });
  }

  /** The server's clock decides, never the browser's. Doc 18's Phase 0 defect 5. */
  assertOpen({ status, expiresAt }: CheckoutRecord): void {
    if (status !== 'OPEN' || expiresAt <= this.clock.now()) {
      throw new CheckoutClosedError();
    }
  }
}
