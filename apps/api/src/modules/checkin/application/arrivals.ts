import { Injectable } from '@nestjs/common';

import { ScansRepository } from '../infrastructure/scans.repository.js';

/**
 * How many people the door has let in at an event (decision 930): its live admissions' `people`
 * summed, so a household's pass counts its N. For a palace family's function, where it becomes
 * "312 of 340 arrived" on the booking (P2c, decision 933).
 */
@Injectable()
export class Arrivals {
  constructor(private readonly scans: ScansRepository) {}

  /**
   * Counted across the organisation, whatever events the member reading is assigned: the venue's
   * booking page shows its function's count to anyone who may read the booking, and a manager
   * who works the bookings is rarely assigned the function's event (decision 933).
   */
  at(eventId: string): Promise<number> {
    return this.scans.arrivedAt(eventId);
  }
}
