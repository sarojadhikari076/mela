import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import { PrismaService } from '#core/database/prisma.service.js';
import { byPage, TimeBudget } from '#core/queue/batches.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { EventsService } from '../../events/index.js';
import { writeBuyerPushOnce } from '../../notifications/index.js';
import { isTomorrowPushDue } from '../domain/event-tomorrow.js';

const HOUR_MS = 3_600_000;
/** Every event that could be tomorrow somewhere, whatever its time zone. */
const LOOK_AHEAD_HOURS = 50;
const EVENTS_PER_PAGE = 100;
/** Inside the reminders' 15-minute interval, beside their own budget. */
const BUDGET_MS = 2 * 60_000;

/**
 * Mela's "see you tomorrow" (decision 1050): each run of the reminders writes the push for every
 * event whose day before it now is, where it happens, once an event and a start. Who hears it is
 * the buyers module's, from the event's orders as they stand when it is sent.
 */
@Injectable()
export class EventTomorrowPushes {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
    private readonly tenant: TenantContext,
    private readonly cls: ClsService,
    private readonly clock: Clock,
  ) {}

  async writeDue(): Promise<void> {
    const now = this.clock.now();
    const budget = new TimeBudget(BUDGET_MS);
    const to = new Date(now.getTime() + LOOK_AHEAD_HOURS * HOUR_MS);
    const pages = byPage((page) => this.events.listStartingBetween(now, to, page), {
      batchSize: EVENTS_PER_PAGE,
      budget,
    });

    for await (const page of pages) {
      for (const { id, organizationId } of page) {
        await this.cls.run(async () => {
          this.tenant.enter(organizationId);
          await this.writeIfDue(id, now);
        });
      }
    }
  }

  private async writeIfDue(eventId: string, now: Date): Promise<void> {
    const event = await this.events.find(eventId);
    const startsAt = new Date(event.startsAt);

    if (event.status !== 'PUBLISHED' || !isTomorrowPushDue(startsAt, event.timezone, now)) {
      return;
    }

    // Keyed on its start too, so an event moved to another day is told again for that one.
    await this.prisma.$transaction((transaction) =>
      writeBuyerPushOnce(transaction, `event-tomorrow:${eventId}:${startsAt.toISOString()}`, {
        kind: 'EVENT_TOMORROW',
        eventId,
      }),
    );
  }
}
