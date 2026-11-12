import { Injectable, type OnModuleInit } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

import { OrganizationLimits } from '../../platform-settings/index.js';
import { AllocationsRepository } from '../infrastructure/allocations.repository.js';

/** Tells the organiser's Plan and limits page how many box office sellers it has. */
@Injectable()
export class SellerUsage implements OnModuleInit {
  constructor(
    private readonly limits: OrganizationLimits,
    private readonly allocations: AllocationsRepository,
    private readonly prisma: PrismaService,
  ) {}

  onModuleInit(): void {
    this.limits.registerUsage(
      'boxOfficeSellers',
      async (organizationId) =>
        (await this.allocations.sellers(this.prisma, organizationId)).length,
    );
  }
}
