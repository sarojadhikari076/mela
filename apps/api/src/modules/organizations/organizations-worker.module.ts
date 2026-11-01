import { Module } from '@nestjs/common';

import { EmailSender } from '../../core/email/email-sender.js';
import { OutboxWorkerModule } from '../../core/outbox/outbox-worker.module.js';
import { IdentityModule } from '../identity/index.js';
import { InvitationEmailHandler } from './application/invitation-email.handler.js';
import { InvitationsRepository } from './infrastructure/invitations.repository.js';

/** The worker's side of organizations. It has no controllers, so no HTTP code loads here. */
@Module({
  imports: [IdentityModule, OutboxWorkerModule],
  providers: [EmailSender, InvitationEmailHandler, InvitationsRepository],
})
export class OrganizationsWorkerModule {}
