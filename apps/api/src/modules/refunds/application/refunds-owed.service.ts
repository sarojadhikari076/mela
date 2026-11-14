import { Injectable } from '@nestjs/common';

import { TenantContext } from '#core/tenancy/tenant-context.js';

import { RefundRunsRepository } from '../infrastructure/refund-runs.repository.js';

/** What the bell asks: the caller's cancelled events that still owe buyers money. */
@Injectable()
export class RefundsOwed {
  constructor(
    private readonly runs: RefundRunsRepository,
    private readonly tenant: TenantContext,
  ) {}

  /** Until it doesn't, a cancelled event can't be archived (decision 622). */
  onEvent(eventId: string): Promise<boolean> {
    return this.runs.owesBuyers(eventId);
  }

  onCancelledEvents(limit: number) {
    return this.runs.owedOnCancelledEvents({
      organizationId: this.tenant.organizationId,
      eventScope: this.tenant.eventScope,
      limit,
    });
  }
}
