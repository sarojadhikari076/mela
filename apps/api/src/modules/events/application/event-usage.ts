import { Injectable, type OnModuleInit } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { OrganizationLimits } from '../../platform-settings/index.js';
import { countEvents, countLiveEvents } from '../infrastructure/event-counts.js';

/** Tells the organiser's Plan and limits page how many events it has (decision 496). */
@Injectable()
export class EventUsage implements OnModuleInit {
  constructor(
    private readonly limits: OrganizationLimits,
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.limits.registerUsage('eventsTotal', (organizationId) =>
      countEvents(this.prisma, organizationId),
    );
    this.limits.registerUsage('eventsLive', (organizationId) =>
      countLiveEvents(this.prisma, organizationId, this.clock.now()),
    );
  }
}
