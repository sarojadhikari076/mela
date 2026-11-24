import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';

import { IdentityModule } from '../identity/index.js';
import { PlatformSettingsModule } from '../platform-settings/index.js';

import { InvitationsController } from './api/invitations.controller.js';
import { MeController } from './api/me.controller.js';
import { OrganizationsController } from './api/organizations.controller.js';
import { PolicyGuard } from './api/policy.guard.js';
import { ReadinessController } from './api/readiness.controller.js';
import { AccountDeletionService } from './application/account-deletion.service.js';
import { InvitationsService } from './application/invitations.service.js';
import { MyOrganizationsService } from './application/my-organizations.service.js';
import { OrganizationsService } from './application/organizations.service.js';
import { ReadinessService } from './application/readiness.service.js';
import { SettingChangeRules } from './application/setting-change-rules.js';
import { TeamUsage } from './application/team-usage.js';
import { AccountDeletionReadModel } from './infrastructure/account-deletion.read-model.js';
import { EventStaffRepository } from './infrastructure/event-staff.repository.js';
import { InvitationsRepository } from './infrastructure/invitations.repository.js';
import { MembersRepository } from './infrastructure/members.repository.js';
import { OrganizationsRepository } from './infrastructure/organizations.repository.js';
import { ReadinessReadModel } from './infrastructure/readiness.read-model.js';
import { StandingBookingsReadModel } from './infrastructure/standing-bookings.read-model.js';

@Module({
  imports: [IdentityModule, PlatformSettingsModule],
  controllers: [InvitationsController, MeController, OrganizationsController, ReadinessController],
  providers: [
    AccountDeletionReadModel,
    AccountDeletionService,
    MyOrganizationsService,
    EventStaffRepository,
    InvitationsRepository,
    InvitationsService,
    MembersRepository,
    OrganizationsRepository,
    OrganizationsService,
    ReadinessReadModel,
    StandingBookingsReadModel,
    SettingChangeRules,
    ReadinessService,
    TeamUsage,
    { provide: APP_GUARD, useClass: PolicyGuard },
  ],
  exports: [EventStaffRepository, OrganizationsService],
})
export class OrganizationsModule {}
