import { Module } from '@nestjs/common';

import { EmailSender } from '#core/email/email-sender.js';
import { OutboxWorkerModule } from '#core/outbox/outbox-worker.module.js';

import { ComplaintEmailsHandler } from './application/complaint-emails.handler.js';
import { ComplaintsRepository } from './infrastructure/complaints.repository.js';

/** Emails buyers about their complaints from the outbox. No controllers, so no HTTP code. */
@Module({
  imports: [OutboxWorkerModule],
  providers: [EmailSender, ComplaintsRepository, ComplaintEmailsHandler],
})
export class ComplaintsWorkerModule {}
