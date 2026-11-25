import { Injectable } from '@nestjs/common';

import { EnvService } from '../config/env.service.js';
import { Clock } from '../time/clock.js';

import { FamilySessionNotValidError } from './family-proof-errors.js';
import { readFamilySession, type ReadFamilySession } from './family-session.js';

/**
 * Reads the family's proof of a number (decision 923) for every way a family comes in: the family
 * page's routes in `hosts`, and a function's routes behind `@RequireOccasion` (ADR 0013). In core,
 * since both need it and neither may import the other.
 */
@Injectable()
export class FamilyProofs {
  constructor(
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  /** The number a proof was made for, and when; anything else is told to prove it again. */
  read(token: string | undefined): ReadFamilySession {
    const proof =
      token === undefined
        ? null
        : readFamilySession(token, this.env.get('TICKET_SIGNING_SECRET'), this.clock.now());

    if (proof === null) {
      throw new FamilySessionNotValidError();
    }

    return proof;
  }
}
