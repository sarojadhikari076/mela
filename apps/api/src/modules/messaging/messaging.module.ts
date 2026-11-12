import { Module } from '@nestjs/common';

import { SmsSender } from '#core/sms/sms-sender.js';

import { PlatformSettingsModule } from '../platform-settings/index.js';

import { CodeAllowance } from './application/code-allowance.service.js';
import { PaidMessages } from './application/paid-messages.service.js';
import { MessagesRepository } from './infrastructure/messages.repository.js';

/**
 * Messages a buyer pays to get their tickets by, such as SMS, and the codes that prove their
 * number (decisions 448 and 453). No controllers, so the HTTP process (codes) and the worker
 * (tickets) share it.
 */
@Module({
  imports: [PlatformSettingsModule],
  providers: [SmsSender, MessagesRepository, PaidMessages, CodeAllowance],
  exports: [SmsSender, MessagesRepository, PaidMessages, CodeAllowance],
})
export class MessagingModule {}
