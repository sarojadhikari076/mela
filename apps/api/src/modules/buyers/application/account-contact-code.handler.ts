import { DEFAULT_LANGUAGE, LANGUAGES, SMS_DIAL_CODES, type LookupContact } from '@mela/contracts';
import { renderTicketLookupEmail } from '@mela/emails';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';

import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';

import { FamilyReach } from '../../hosts/index.js';
import { OccasionReach } from '../../occasions/index.js';
import { OrdersRepository } from '../../orders/index.js';
import { LookupCodeIssuer } from '../../ticketing/index.js';

import { ACCOUNT_CONTACT_REQUESTED_TOPIC } from './account-contacts.js';

/** Nepal's mobiles, which may start a function (decision 1107). */
const NEPAL_PREFIX = `+${SMS_DIAL_CODES.NP}`;

const language = z.enum(LANGUAGES).default(DEFAULT_LANGUAGE);

const accountContactPayloadSchema = z.union([
  z.object({ email: z.email(), language }),
  z.object({ phone: z.string().startsWith('+'), language }),
]);

/**
 * Sends the code that proves a contact for a buyer account (decision 1033), as Find my tickets'
 * issuer does: only to a contact with something to open, its orders or a mobile's family booking at
 * a venue approved to text, so an account can't make Mela email or text a stranger.
 */
@Injectable()
export class AccountContactCodeHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly issuer: LookupCodeIssuer,
    private readonly orders: OrdersRepository,
    private readonly families: FamilyReach,
    private readonly occasions: OccasionReach,
  ) {}

  onModuleInit(): void {
    this.registry.on(ACCOUNT_CONTACT_REQUESTED_TOPIC, (payload) => this.handle(payload));
  }

  async handle(payload: unknown): Promise<void> {
    const { language: chosen, ...contact } = accountContactPayloadSchema.parse(payload);

    await this.issuer.issue({
      contact,
      purpose: 'account',
      language: chosen,
      isKnown: () => this.opensSomething(contact),
      email: { tag: 'account-contact-code', render: renderTicketLookupEmail },
    });
  }

  private async opensSomething(contact: LookupContact): Promise<boolean> {
    if (await this.orders.hasBuyer(contact)) {
      return true;
    }

    // A mobile only a palace booking knows is texted as the family's own code would be: only for a
    // venue staff approved to text, so a booking can't make Mela text a stranger (decision 738).
    // A function's member proved their number with a code already, or a proved host added them.
    // A Nepali mobile may start a function, as anyone's may by the start code (decisions 1107 and
    // 1125), which an account needs one proved for.
    return (
      'phone' in contact &&
      (contact.phone.startsWith(NEPAL_PREFIX) ||
        (await this.occasions.reaches(contact.phone)) ||
        (await this.families.mayBeTexted(contact.phone)))
    );
  }
}
