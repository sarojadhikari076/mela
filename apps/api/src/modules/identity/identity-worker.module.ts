import { Module } from '@nestjs/common';

import { EmailSender } from '#core/email/email-sender.js';
import { OutboxWorkerModule } from '#core/outbox/outbox-worker.module.js';

import { MessagingModule } from '../messaging/index.js';

import { AccountEmailHandler } from './application/account-email.handler.js';
import { EmailCodeHandler } from './application/email-code.handler.js';
import { PasswordEmailHandler } from './application/password-email.handler.js';
import { SignInCodeHandler } from './application/sign-in-code.handler.js';
import { UserDirectory } from './application/user-directory.js';

/**
 * The worker's side of identity. It sends account emails and buyers' sign-in codes, the texted
 * ones within messaging's allowance, and has no controllers.
 */
@Module({
  imports: [OutboxWorkerModule, MessagingModule],
  providers: [
    AccountEmailHandler,
    EmailCodeHandler,
    EmailSender,
    PasswordEmailHandler,
    SignInCodeHandler,
    UserDirectory,
  ],
})
export class IdentityWorkerModule {}
