import { Injectable } from '@nestjs/common';
import type { ErasureResult, VerifyBuyerData } from '@ticketpulse/contracts';

import { EnvService } from '#core/config/env.service.js';
import { Clock } from '#core/time/clock.js';

import { LookupCodeVerifier } from '../../ticketing/index.js';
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
    private readonly erasure: ErasureRepository,
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  async erase({ email, code }: VerifyBuyerData): Promise<ErasureResult> {
    await this.codes.spend(email, code, 'erasure');

    const pseudonym = pseudonymFor(email, this.env.get('TICKET_SIGNING_SECRET'));
    const identifiers = await this.erasure.identifiersFor(email);
    const terms: ScrubTerm[] = [
      [email, pseudonym.email],
      ...identifiers.map((term): ScrubTerm => [term, ERASED_NAME]),
    ];

    return this.erasure.erase(email, { pseudonym, terms, now: this.clock.now() });
  }
}
