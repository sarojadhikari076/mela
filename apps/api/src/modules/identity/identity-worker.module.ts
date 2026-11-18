import { Module } from '@nestjs/common';

import { EmailSender } from '#core/email/email-sender.js';
import { OutboxWorkerModule } from '#core/outbox/outbox-worker.module.js';

import { AccountEmailHandler } from './application/account-email.handler.js';
import { EmailCodeHandler } from './application/email-code.handler.js';
import { PasswordEmailHandler } from './application/password-email.handler.js';
import { UserDirectory } from './application/user-directory.js';

/** The worker's side of identity. It sends account emails, and has no controllers. */
@Module({
  imports: [OutboxWorkerModule],
  providers: [
    AccountEmailHandler,
    EmailCodeHandler,
    EmailSender,
    PasswordEmailHandler,
    UserDirectory,
  ],
})
export class IdentityWorkerModule {}
