import { Injectable } from '@nestjs/common';
import { promoCodeTextSchema } from '@ticketpulse/contracts';
import type { Discount } from '@ticketpulse/pricing';

import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import { Clock } from '../../../core/time/clock.js';
import { PromoCodeNotValidError } from '../domain/promo-errors.js';
import { appliesTo, customerHash, discountOf, isRedeemable } from '../domain/promo-rules.js';
import { PromoCodesRepository } from '../infrastructure/promo-codes.repository.js';
import { PromoRedemptionsRepository } from '../infrastructure/promo-redemptions.repository.js';

export type AppliedPromo = { promoCodeId: string; discount: Discount; ticketTypeIds: string[] };

/**
 * A promise that a code's use is reserved for a checkout, like a hold is for capacity. Checkout
 * calls this when it arrives, and applies `discount` to `ticketTypeIds` through `calculatePrice`.
 */
@Injectable()
export class PromoRedemptionsService {
  constructor(
    private readonly codes: PromoCodesRepository,
    private readonly redemptions: PromoRedemptionsRepository,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
  ) {}

  async apply(input: {
    eventId: string;
    checkoutId: string;
    code: string;
    email: string;
    ticketTypeIds: string[];
  }): Promise<AppliedPromo> {
    const { organizationId } = this.tenant;
    const text = promoCodeTextSchema.safeParse(input.code);
    const record = text.success
      ? (await this.codes.list(input.eventId)).find(({ code }) => code === text.data)
      : undefined;
    const ticketTypeIds = record ? appliesTo(record.ticketTypeIds, input.ticketTypeIds) : [];

    if (!record || !isRedeemable(record, this.clock.now()) || ticketTypeIds.length === 0) {
      throw new PromoCodeNotValidError();
    }

    const applied = {
      promoCodeId: record.id,
      discount: discountOf(record.discountType, record.value),
      ticketTypeIds,
    };
    const existing = await this.redemptions.findLive(organizationId, input.checkoutId);

    // A retry of the same request, which must not take a second use.
    if (existing?.promoCodeId === record.id) {
      return applied;
    }

    await this.redemptions.take({
      organizationId,
      eventId: input.eventId,
      promoCodeId: record.id,
      checkoutId: input.checkoutId,
      customerHash: customerHash(input.email),
      maxPerCustomer: record.maxPerCustomer,
    });

    return applied;
  }

  confirm(checkoutId: string): Promise<void> {
    return this.redemptions.confirm(this.tenant.organizationId, checkoutId);
  }

  async release(checkoutId: string): Promise<void> {
    await this.redemptions.release(this.tenant.organizationId, checkoutId);
  }
}
