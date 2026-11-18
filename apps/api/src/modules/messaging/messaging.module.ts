import { Module } from '@nestjs/common';

import { SmsSender } from '#core/sms/sms-sender.js';

import { PlatformSettingsModule } from '../platform-settings/index.js';

import { BookingMessages } from './application/booking-messages.service.js';
import { CodeAllowance } from './application/code-allowance.service.js';
import { PaidMessages } from './application/paid-messages.service.js';
import { RecipientAllowance } from './application/recipient-allowance.service.js';
import { RecordedSms } from './application/recorded-sms.js';
import { MessagesRepository } from './infrastructure/messages.repository.js';

/**
 * Messages a buyer pays to get their tickets by, such as SMS, and the codes that prove their
 * number (decisions 448 and 453), and a venue's texts to a family about their booking, on its plan
 * (721). No controllers, so the HTTP process (codes) and the worker (tickets, reminders) share it.
 */
@Module({
  imports: [PlatformSettingsModule],
  providers: [
    SmsSender,
    MessagesRepository,
    RecordedSms,
    PaidMessages,
    BookingMessages,
    CodeAllowance,
    RecipientAllowance,
  ],
  exports: [SmsSender, MessagesRepository, PaidMessages, BookingMessages, CodeAllowance],
})
export class MessagingModule {}
