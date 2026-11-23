import {
  lookupContactOf,
  type AccountDeletion,
  type ErasureResult,
  type LookupContact,
  type VerifyBuyerData,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';
import { Clock } from '#core/time/clock.js';

import { contactValue, LookupCodeVerifier, LookupContacts } from '../../ticketing/index.js';
import { ERASED_NAME, pseudonymFor } from '../domain/erasure.js';
import { accountReportKeys, buyerKeysOf, type BuyerKeys } from '../infrastructure/buyer-keys.js';
import {
  ErasureRepository,
  type ErasureTarget,
  type ScrubTerm,
} from '../infrastructure/erasure.repository.js';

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

    return this.erasure.erase(await this.targetOf(contact, buyerKeysOf(contact), this.clock.now()));
  }

  /** Refuses an account on a team before anything is asked of its owner (decision 1048). */
  assertAccountMayClose(userId: string): Promise<void> {
    return this.erasure.assertMayClose(userId);
  }

  /**
   * A buyer account closed by its owner (decision 1048), whose code the caller has spent: what
   * each contact it proved reaches, as that contact's own erasure would take it, and the reports
   * made from the account. Only this account goes: an address it proved that another account
   * signs in with leaves that account alone, unlike My data's erasure by that address.
   */
  async eraseAccount(userId: string, contacts: readonly LookupContact[]): Promise<AccountDeletion> {
    const now = this.clock.now();
    const targets = await Promise.all([
      ...contacts.map((contact) =>
        this.targetOf(contact, { ...buyerKeysOf(contact), accountEmail: null }, now),
      ),
      this.accountTarget(userId, now),
    ]);

    return this.erasure.eraseHolder(userId, targets, now);
  }

  private async targetOf(
    contact: LookupContact,
    keys: BuyerKeys,
    now: Date,
  ): Promise<ErasureTarget> {
    return {
      keys,
      phone: 'phone' in contact ? contact.phone : null,
      write: await this.writeFor(
        contactValue(contact),
        keys,
        'email' in contact ? [contact.email] : [],
        now,
      ),
    };
  }

  /** The reports made signed in, under a pseudonym of the account's own. */
  private async accountTarget(userId: string, now: Date): Promise<ErasureTarget> {
    const keys = accountReportKeys(userId);

    return { keys, phone: null, write: await this.writeFor(userId, keys, [], now) };
  }

  private async writeFor(
    seed: string,
    keys: BuyerKeys,
    ownEmails: readonly string[],
    now: Date,
  ): Promise<ErasureTarget['write']> {
    const pseudonym = pseudonymFor(seed, this.env.get('TICKET_SIGNING_SECRET'));
    const { emails, others } = await this.erasure.identifiersFor(keys, ownEmails);
    const terms: ScrubTerm[] = [
      ...emails.map((email): ScrubTerm => [email, pseudonym.email]),
      ...others.map((term): ScrubTerm => [term, ERASED_NAME]),
    ];

    return { pseudonym, terms, now };
  }
}
