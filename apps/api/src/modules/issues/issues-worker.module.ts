import { Module } from '@nestjs/common';

import { EmailSender } from '../../core/email/email-sender.js';
import { OutboxWorkerModule } from '../../core/outbox/outbox-worker.module.js';

import { IssueEmailsHandler } from './application/issue-emails.handler.js';
import { IssuesRepository } from './infrastructure/issues.repository.js';

/**
 * Emails reporters from the outbox. Urgent notices to the team go through `team.notice`. It has
 * no controllers, so no HTTP code loads here.
 */
@Module({
  imports: [OutboxWorkerModule],
  providers: [EmailSender, IssuesRepository, IssueEmailsHandler],
})
export class IssuesWorkerModule {}
