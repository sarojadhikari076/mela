import { Module } from '@nestjs/common';

import { SmsSender } from '#core/sms/sms-sender.js';

import { CodeAllowance } from './application/code-allowance.service.js';
import { PaidMessages } from './application/paid-messages.service.js';
import { MessagesRepository } from './infrastructure/messages.repository.js';

/**
 * Paid messages, such as SMS, and what each costs the organiser (decisions 447 and 448). No
 * controllers, so the HTTP process (checkout codes) and the worker (tickets) share it.
 */
@Module({
  providers: [SmsSender, MessagesRepository, PaidMessages, CodeAllowance],
  exports: [SmsSender, MessagesRepository, PaidMessages, CodeAllowance],
})
export class MessagingModule {}
