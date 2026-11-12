import { Injectable, type OnModuleInit } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { OrganizationLimits } from '../../platform-settings/index.js';
import { InvitationsRepository } from '../infrastructure/invitations.repository.js';

/** Tells the organiser's Plan and limits page how big its team is, invitations included. */
@Injectable()
export class TeamUsage implements OnModuleInit {
  constructor(
    private readonly limits: OrganizationLimits,
    private readonly invitations: InvitationsRepository,
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.limits.registerUsage('teamMembers', (organizationId) =>
      this.invitations.countTeam(this.prisma, organizationId, this.clock.now()),
    );
  }
}
