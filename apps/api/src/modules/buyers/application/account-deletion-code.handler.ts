import { DEFAULT_LANGUAGE, LANGUAGES } from '@mela/contracts';
import { renderAccountDeletionCodeEmail } from '@mela/emails';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';

import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';

import { LookupCodeIssuer } from '../../ticketing/index.js';

import { ACCOUNT_DELETION_REQUESTED_TOPIC } from './account-data.js';

const language = z.enum(LANGUAGES).default(DEFAULT_LANGUAGE);

const payloadSchema = z.union([
  z.object({ email: z.email(), language }),
  z.object({ phone: z.string().startsWith('+'), language }),
]);

/**
 * Sends the code that closes a buyer account (decision 1048) to what it signs in with. The session
 * that asked proves the account exists, so it always goes, within the contact's usual limits.
 */
@Injectable()
export class AccountDeletionCodeHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly issuer: LookupCodeIssuer,
  ) {}

  onModuleInit(): void {
    this.registry.on(ACCOUNT_DELETION_REQUESTED_TOPIC, (payload) => this.handle(payload));
  }

  async handle(payload: unknown): Promise<void> {
    const { language: chosen, ...contact } = payloadSchema.parse(payload);

    await this.issuer.issue({
      contact,
      purpose: 'deletion',
      language: chosen,
      isKnown: () => Promise.resolve(true),
      email: { tag: 'account-deletion-code', render: renderAccountDeletionCodeEmail },
    });
  }
}
