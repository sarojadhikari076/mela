import { Injectable, type OnModuleInit } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import { z } from 'zod';

import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';

import { BOOKING_CHANGED_TOPIC, FamilyBookings } from '../../bookings/index.js';

import { FunctionPasses } from './function-passes.js';

const changedSchema = z.object({ organizationId: z.uuid(), bookingId: z.uuid() });

/**
 * A function follows its booking (doc 22, P2c; decision 934). `bookings` writes
 * `booking.changed` in the transaction of every step that confirms, moves, renames or cancels a
 * booking, and knows nothing of passes; this reads the booking as it now stands, through the port
 * `hosts` already reads it by, and makes the function's event and passes match. It carries no
 * change of its own, so an event seen twice, late or out of order changes nothing (rule 4).
 */
@Injectable()
export class FunctionFollower implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly bookings: FamilyBookings,
    private readonly passes: FunctionPasses,
    private readonly tenant: TenantContext,
    private readonly cls: ClsService,
  ) {}

  onModuleInit(): void {
    this.registry.on(BOOKING_CHANGED_TOPIC, (payload) => this.follow(payload));
  }

  async follow(payload: unknown): Promise<void> {
    const { organizationId, bookingId } = changedSchema.parse(payload);

    await this.cls.run(async () => {
      this.tenant.enter(organizationId);

      const facts = await this.bookings.facts(bookingId);

      if (facts) {
        await this.passes.follow(facts);
      }
    });
  }
}
