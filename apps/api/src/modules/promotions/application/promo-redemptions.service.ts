import { promoCodeTextSchema } from '@mela/contracts';
import type { PromoDiscountType } from '@mela/contracts';
import type { Discount } from '@mela/pricing';
import { Injectable } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { PromoCodeNotValidError } from '../domain/promo-errors.js';
import {
  appliesTo,
  customerHash,
  discountOf,
  isRedeemable,
  provisionalCustomerHash,
} from '../domain/promo-rules.js';
import { PromoCodesRepository } from '../infrastructure/promo-codes.repository.js';
import { PromoRedemptionsRepository } from '../infrastructure/promo-redemptions.repository.js';

export type AppliedPromo = {
  promoCodeId: string;
  code: string;
  discountType: PromoDiscountType;
  value: number;
  discount: Discount;
  ticketTypeIds: string[];
};

type ApplyArgs = {
  eventId: string;
  checkoutId: string;
  code: string;
  currency: string;
  /** Empty until the buyer gets there. `rebind` checks their limit once they do. */
  email: string;
  ticketTypeIds: string[];
};

type CheckArgs = {
  eventId: string;
  code: string;
  currency: string;
  ticketTypeIds: string[];
};

/**
 * A promise that a code's use is reserved for a checkout, like a hold is for capacity. Checkout
 * applies `discount` to `ticketTypeIds` through `calculatePrice`.
 */
@Injectable()
export class PromoRedemptionsService {
  constructor(
    private readonly codes: PromoCodesRepository,
    private readonly redemptions: PromoRedemptionsRepository,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
    private readonly env: EnvService,
  ) {}

  private get secret(): string {
    return this.env.get('TICKET_SIGNING_SECRET');
  }

  /** Everything that needs no use taken, so a bad code changes nothing. */
  async check(input: CheckArgs): Promise<AppliedPromo> {
    const text = promoCodeTextSchema.safeParse(input.code);
    const record = text.success ? await this.codes.findByCode(input.eventId, text.data) : null;
    const ticketTypeIds = record ? appliesTo(record.ticketTypeIds, input.ticketTypeIds) : [];

    if (
      !record ||
      record.currency !== input.currency ||
      !isRedeemable(record, this.clock.now()) ||
      ticketTypeIds.length === 0
    ) {
      throw new PromoCodeNotValidError();
    }

    const { id: promoCodeId, code, discountType, value } = record;

    return {
      promoCodeId,
      code,
      discountType,
      value,
      discount: discountOf(discountType, value),
      ticketTypeIds,
    };
  }

  async apply(input: ApplyArgs): Promise<AppliedPromo> {
    const { organizationId } = this.tenant;
    const applied = await this.check(input);
    const { checkoutId, eventId, email } = input;
    const existing = await this.redemptions.findLive(organizationId, checkoutId);

    // A retry of the same request, which must not take a second use.
    if (existing?.promoCodeId === applied.promoCodeId) {
      return applied;
    }

    const record = await this.codes.find(eventId, applied.promoCodeId);

    await this.redemptions.take({
      organizationId,
      eventId,
      promoCodeId: applied.promoCodeId,
      checkoutId,
      customerHash: email
        ? customerHash(email, this.secret)
        : provisionalCustomerHash(checkoutId, this.secret),
      maxPerCustomer: email ? (record?.maxPerCustomer ?? null) : null,
    });

    return applied;
  }

  /** True while the buyer is still within the code's limit for them. */
  async rebind(eventId: string, promoCodeId: string, checkoutId: string, email: string) {
    const record = await this.codes.find(eventId, promoCodeId);

    return this.redemptions.rebind({
      organizationId: this.tenant.organizationId,
      checkoutId,
      customerHash: customerHash(email, this.secret),
      maxPerCustomer: record?.maxPerCustomer ?? null,
    });
  }

  async release(checkoutId: string): Promise<void> {
    await this.redemptions.release(this.tenant.organizationId, checkoutId);
  }
}
