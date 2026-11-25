import type { FamilyBooking } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import type { FamilyCredential } from '#core/family-proof/family-callers.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';

import { FamilyBookings } from '../../bookings/index.js';
import { canDo } from '../domain/family-access.js';

import { FamilyPages, summaryOf } from './family-pages.js';
import { GuestBook } from './guest-book.js';
import { fromBooking } from './guest-function.js';

/**
 * One booking as the family's page shows it (P2a and P2b): the function, the payments for a
 * reader who may see them, the people the host trusts for the host, and the headcount for every
 * reader. Apart from `FamilyPages`, whose access the gift ledger shares, so that module needs no
 * guests or passes of its own (decision 914).
 */
@Injectable()
export class FamilyView {
  constructor(
    private readonly pages: FamilyPages,
    private readonly bookings: FamilyBookings,
    private readonly guests: GuestBook,
    private readonly tenant: TenantContext,
  ) {}

  async read(credential: FamilyCredential, bookingId: string): Promise<FamilyBooking> {
    return this.pages.open(await this.pages.callerOf(credential), bookingId, async (opened) => {
      const { facts, access, delegates } = opened;

      return {
        ...summaryOf(opened),
        plates: facts.plates,
        money: canDo(access, 'MONEY') ? await this.bookings.money(facts) : null,
        delegates: canDo(access, 'DELEGATES') ? delegates : null,
        headcount: await this.guests.headcount(fromBooking(facts, this.tenant.organizationId)),
      };
    });
  }
}
