import type { HouseholdInvitation } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { Arrivals } from '../../checkin/index.js';
import { TicketQrs } from '../../ticketing/index.js';
import { FunctionEventsRepository } from '../infrastructure/function-events.repository.js';
import type { HouseholdRow } from '../infrastructure/households.repository.js';

export type HouseholdPass = NonNullable<HouseholdInvitation['pass']>;

/**
 * What the family, a household and the venue read of a function's passes (P2c, decisions 932 and
 * 933): a household's own pass, and the people the door has let in. In the HTTP app only.
 */
@Injectable()
export class FunctionReads {
  constructor(
    private readonly qrs: TicketQrs,
    private readonly arrivals: Arrivals,
    private readonly functionEvents: FunctionEventsRepository,
  ) {}

  /** The pass a household shows at the gate: its QR, its code and how many it admits. */
  async passOf(household: HouseholdRow): Promise<HouseholdPass | null> {
    if (household.passOrderId === null) {
      return null;
    }

    // Only a pass still valid: a revoked one has no QR to show.
    const [qr] = await this.qrs.forOrder(household.passOrderId);

    return qr ? { qrSvg: qr.qrSvg, code: qr.doorCode, admits: household.invited } : null;
  }

  /** People the door has let in at the function, or null before it has an event. */
  async arrived(bookingId: string): Promise<number | null> {
    const made = await this.functionEvents.find(bookingId);

    return made ? this.arrivals.at(made.eventId) : null;
  }
}
