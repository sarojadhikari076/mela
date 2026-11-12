import { lookupContactOf, type ErasureResult, type VerifyBuyerData } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';
import { Clock } from '#core/time/clock.js';

import { contactValue, LookupCodeVerifier, LookupContacts } from '../../ticketing/index.js';
import { ERASED_NAME, pseudonymFor } from '../domain/erasure.js';
import { ErasureRepository, type ScrubTerm } from '../infrastructure/erasure.repository.js';

/**
 * The UK GDPR right to erasure, self-service (doc 09). The code is a different code from the one
 * that downloads a copy: this half cannot be undone, so it is not something a buyer can be talked
 * into spending by mistake.
 */
@Injectable()
export class ErasureService {
  constructor(
    private readonly codes: LookupCodeVerifier,
    private readonly contacts: LookupContacts,
    private readonly erasure: ErasureRepository,
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  /**
   * By a number, everything that number was proved on goes, the email beside it included: proving
   * the number at checkout proved that whoever typed both was its owner (decision 455).
   */
  async erase(body: VerifyBuyerData): Promise<ErasureResult> {
    const contact = this.contacts.read(lookupContactOf(body));

    await this.codes.spend(contact, body.code, 'erasure');

    const pseudonym = pseudonymFor(contactValue(contact), this.env.get('TICKET_SIGNING_SECRET'));
    const { emails, others } = await this.erasure.identifiersFor(contact);
    const terms: ScrubTerm[] = [
      ...emails.map((email): ScrubTerm => [email, pseudonym.email]),
      ...others.map((term): ScrubTerm => [term, ERASED_NAME]),
    ];

    return this.erasure.erase(contact, { pseudonym, terms, now: this.clock.now() });
  }
}
