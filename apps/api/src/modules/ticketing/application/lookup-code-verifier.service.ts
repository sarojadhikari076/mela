import { Injectable } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';
import { Clock } from '#core/time/clock.js';

import { hashLookupCode, hashLookupEmail, type LookupPurpose } from '../domain/lookup-code.js';
import { LookupCodeNotValidError } from '../domain/ticket-errors.js';
import { TicketLookupsRepository } from '../infrastructure/ticket-lookups.repository.js';

/**
 * Spends an emailed code, which is how someone with no account proves an address is theirs. One
 * class, so both the things a code can open — a buyer's orders and a buyer's own record under doc
 * 09 — check it the same way, and the purpose is part of what is checked.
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
   * every failure is the same error, so a guess learns nothing about the address or the code.
   */
  async spend(email: string, code: string, purpose: LookupPurpose): Promise<void> {
    const secret = this.env.get('TICKET_SIGNING_SECRET');
    const emailHash = hashLookupEmail(email, secret, purpose);

    if (!(await this.lookups.spendAttempt(emailHash, this.clock.now()))) {
      throw new LookupCodeNotValidError();
    }

    const lookup = await this.lookups.find(emailHash);

    if (
      lookup?.codeHash !== hashLookupCode(email, code, secret, purpose) ||
      !(await this.lookups.consume(lookup.id))
    ) {
      throw new LookupCodeNotValidError();
    }
  }
}
