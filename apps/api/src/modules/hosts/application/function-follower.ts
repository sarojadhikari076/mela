import { Injectable, type OnModuleInit } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import { z } from 'zod';

import { OccasionContext } from '#core/occasion-scope/occasion-context.js';
import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';

import { BOOKING_CHANGED_TOPIC, FamilyBookings } from '../../bookings/index.js';
import { OCCASION_CHANGED_TOPIC, occasionChangedSchema } from '../../occasions/index.js';

import { FunctionPasses } from './function-passes.js';
import { fromBooking } from './guest-function.js';
import { GuestFunctions } from './guest-functions.js';

const changedSchema = z.object({ organizationId: z.uuid(), bookingId: z.uuid() });

/**
 * A function follows what it is (doc 22, P2c; decisions 934 and 1121). `bookings` writes
 * `booking.changed` in the transaction of every step that confirms, moves, renames or cancels a
 * booking, and `occasions` writes `occasion.changed` for a function no venue booked; neither knows
 * anything of passes. This reads the function as it now stands and makes its event and passes
 * match. Neither event carries a change of its own, so one seen twice, late or out of order
 * changes nothing (rule 4).
 */
@Injectable()
export class FunctionFollower implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly bookings: FamilyBookings,
    private readonly functions: GuestFunctions,
    private readonly passes: FunctionPasses,
    private readonly tenant: TenantContext,
    private readonly occasion: OccasionContext,
    private readonly cls: ClsService,
  ) {}

  onModuleInit(): void {
    this.registry.on(BOOKING_CHANGED_TOPIC, (payload) => this.follow(payload));
    this.registry.on(OCCASION_CHANGED_TOPIC, (payload) => this.followOccasion(payload));
  }

  async follow(payload: unknown): Promise<void> {
    const { organizationId, bookingId } = changedSchema.parse(payload);

    await this.cls.run(async () => {
      this.tenant.enter(organizationId);
      // The booking's function, which shares its id (1105): its guests and event (decision 1120).
      this.occasion.enterFunction(bookingId);

      const facts = await this.bookings.facts(bookingId);

      if (facts) {
        await this.passes.follow(fromBooking(facts, organizationId));
      }
    });
  }

  /** A function no venue booked; a palace's follows its booking's own event instead. */
  async followOccasion(payload: unknown): Promise<void> {
    const { occasionId } = occasionChangedSchema.parse(payload);

    await this.cls.run(async () => {
      const guestFunction = await this.functions.enter(occasionId);

      if (guestFunction?.bookingId === null) {
        this.occasion.enterFunction(occasionId);
        await this.passes.follow(guestFunction);
      }
    });
  }
}
