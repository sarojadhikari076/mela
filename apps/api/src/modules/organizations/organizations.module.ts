import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';

import { IdentityModule } from '../identity/index.js';
import { OrganizationsController } from './api/organizations.controller.js';
import { PolicyGuard } from './api/policy.guard.js';
import { OrganizationsService } from './application/organizations.service.js';
import { OrganizationsRepository } from './infrastructure/organizations.repository.js';

@Module({
  imports: [IdentityModule],
  controllers: [OrganizationsController],
  providers: [
    OrganizationsRepository,
    OrganizationsService,
    { provide: APP_GUARD, useClass: PolicyGuard },
  ],
})
export class OrganizationsModule {}
