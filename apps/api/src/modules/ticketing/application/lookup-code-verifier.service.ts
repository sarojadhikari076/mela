import { timingSafeEqual } from 'node:crypto';

import type { LookupContact } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';
import { Clock } from '#core/time/clock.js';

import { hashLookupCode, hashLookupContact, type LookupPurpose } from '../domain/lookup-code.js';
import { LookupCodeNotValidError } from '../domain/ticket-errors.js';
import { TicketLookupsRepository } from '../infrastructure/ticket-lookups.repository.js';

/**
 * Spends a code sent to an address or a number, which is how someone with no account proves it is
 * theirs. One class, so both the things a code can open — a buyer's orders and a buyer's own record
 * under doc 09 — check it the same way, and the purpose is part of what is checked.
 */
@Injectable()
export class LookupCodeVerifier {
  constructor(
    private readonly lookups: TicketLookupsRepository,
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  /**
   * An attempt is spent before the code is compared, so parallel guesses cannot share one, and
   * every failure is the same error, so a guess learns nothing about the contact or the code.
   */
  async spend(contact: LookupContact, code: string, purpose: LookupPurpose): Promise<void> {
    const secret = this.env.get('TICKET_SIGNING_SECRET');
    const contactHash = hashLookupContact(contact, secret, purpose);

    if (!(await this.lookups.spendAttempt(contactHash, this.clock.now()))) {
      throw new LookupCodeNotValidError();
    }

    const lookup = await this.lookups.find(contactHash);

    if (
      !lookup ||
      !isSameHash(lookup.codeHash, hashLookupCode(contact, code, secret, purpose)) ||
      !(await this.lookups.consume(lookup.id))
    ) {
      throw new LookupCodeNotValidError();
    }
  }
}

/** In constant time, as every other secret here is compared. */
function isSameHash(stored: string, given: string): boolean {
  const left = Buffer.from(stored);
  const right = Buffer.from(given);

  return left.length === right.length && timingSafeEqual(left, right);
}
