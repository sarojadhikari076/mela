import { Module } from '@nestjs/common';

import { TicketingModule } from '../ticketing/index.js';

import { ContactsController } from './api/contacts.controller.js';
import { ContactBook } from './application/contact-book.js';
import { ContactsService } from './application/contacts.service.js';
import { ContactsRepository } from './infrastructure/contacts.repository.js';

/**
 * An account's contacts (ADR 0014, decision 1126): the households it keeps and invites by picking
 * them. `hosts` invites from them through `ContactBook`, and tells `ContactHistory` what each was
 * invited to, which it provides globally since this module can't import it.
 */
@Module({
  imports: [TicketingModule],
  controllers: [ContactsController],
  providers: [ContactsService, ContactBook, ContactsRepository],
  exports: [ContactBook],
})
export class ContactsModule {}
