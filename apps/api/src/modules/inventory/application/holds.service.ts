import { Injectable } from '@nestjs/common';
import type { Prisma } from '@ticketpulse/db';

import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import { Clock } from '../../../core/time/clock.js';
import { normalizeHoldItems, type HoldItem } from '../domain/hold-items.js';
import { HoldsRepository } from '../infrastructure/holds.repository.js';

/** The server enforces this. A countdown in the browser is only a display. */
export const HOLD_DURATION_MS = 15 * 60 * 1_000;
export const PAYMENT_EXTENSION_MS = 10 * 60 * 1_000;

type PlaceArgs = {
  eventId: string;
  checkoutId: string;
  items: readonly HoldItem[];
};

/** A promise that capacity is reserved for a checkout. See docs/07-critical-flows.md. */
@Injectable()
export class HoldsService {
  constructor(
    private readonly holds: HoldsRepository,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
  ) {}

  /** Every pool in the basket is held, or none are. */
  async place(input: PlaceArgs): Promise<{ expiresAt: Date }> {
    const items = normalizeHoldItems(input.items);
    const expiresAt = new Date(this.clock.now().getTime() + HOLD_DURATION_MS);

    await this.holds.place({
      ...input,
      organizationId: this.tenant.organizationId,
      items,
      expiresAt,
    });

    return { expiresAt };
  }

  release(checkoutId: string): Promise<void> {
    return this.holds.release(this.tenant.organizationId, checkoutId);
  }

  /** Doc 07: starting payment extends a hold once. */
  async extend(checkoutId: string, expiresAt: Date): Promise<void> {
    await this.holds.extend(this.tenant.organizationId, checkoutId, expiresAt);
  }

  convert(transaction: Prisma.TransactionClient, checkoutId: string): Promise<void> {
    return this.holds.convert(transaction, this.tenant.organizationId, checkoutId);
  }

  /** Doc 07: capacity only comes back when the organiser chooses to sell it again. */
  returnSold(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    items: readonly HoldItem[],
  ): Promise<void> {
    return this.holds.returnSold(transaction, organizationId, normalizeHoldItems(items));
  }

  /** Inside the caller's transaction, in pool id order like everything that takes capacity. */
  takeSold(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    items: readonly HoldItem[],
  ): Promise<void> {
    return this.holds.takeSold(transaction, organizationId, normalizeHoldItems(items));
  }

  /** Runs for every tenant, from the worker. */
  expireDue(): Promise<number> {
    return this.holds.expireDue(this.clock.now());
  }
}
