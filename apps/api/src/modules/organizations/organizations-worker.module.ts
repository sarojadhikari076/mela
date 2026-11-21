import { Module } from '@nestjs/common';

import { EmailSender } from '#core/email/email-sender.js';
import { OutboxWorkerModule } from '#core/outbox/outbox-worker.module.js';

import { IdentityModule } from '../identity/index.js';
import { PushModule } from '../notifications/index.js';

import { InvitationEmailHandler } from './application/invitation-email.handler.js';
import { StaffPushesHandler } from './application/staff-pushes.handler.js';
import { TeamNoticesHandler } from './application/team-notices.handler.js';
import { InvitationsRepository } from './infrastructure/invitations.repository.js';
import { MembersRepository } from './infrastructure/members.repository.js';
import { OrganizationsRepository } from './infrastructure/organizations.repository.js';

/** The worker's side of organizations. It has no controllers, so no HTTP code loads here. */
@Module({
  imports: [IdentityModule, OutboxWorkerModule, PushModule],
  providers: [
    EmailSender,
    InvitationEmailHandler,
    InvitationsRepository,
    MembersRepository,
    OrganizationsRepository,
    StaffPushesHandler,
    TeamNoticesHandler,
  ],
})
export class OrganizationsWorkerModule {}
