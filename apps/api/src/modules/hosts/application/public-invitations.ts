import type { PublicInvitation } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { looksLikeInviteCode, OccasionFacts } from '../../occasions/index.js';
import { InvitationNotFoundError } from '../domain/guest-errors.js';

/**
 * A function's public invitation (ADR 0015), which the family shares to any chat, group or post:
 * anyone with its code reads the function's name, kind, day, setting and place, and whether it is
 * still to come. Never its guests, its people, its money or its booking. A code that isn't one,
 * and a function no longer the family's, are the same 404.
 */
@Injectable()
export class PublicInvitations {
  constructor(private readonly facts: OccasionFacts) {}

  async read(code: string): Promise<PublicInvitation> {
    const found = looksLikeInviteCode(code) ? await this.facts.invitedBy(code) : null;

    if (!found) {
      throw new InvitationNotFoundError();
    }

    return { function: found.function, status: found.status };
  }
}
