import type { Calendar, CalendarQuery } from '@mela/contracts';
import { addDays, bikramSambatMonthDays, dateInNepal } from '@mela/i18n';
import { Injectable } from '@nestjs/common';

import { Clock } from '#core/time/clock.js';

import { SaaitDates } from '../../platform-settings/index.js';
import { VenueReads } from '../../venues/index.js';
import { slotStates } from '../domain/slots.js';
import { BookingsRepository } from '../infrastructure/bookings.repository.js';

const slotKey = (date: string, hallId: string, shiftId: string) => `${date}|${hallId}|${shiftId}`;

/**
 * A venue's month, phone first (doc 22, P1d): every day of a Bikram Sambat month, its saait kinds,
 * and for each hall and shift whether it is free, whose it is, and who waits on it. One read, so a
 * manager answers "is Mangsir 25 evening free?" without a second round trip.
 */
@Injectable()
export class CalendarService {
  constructor(
    private readonly bookings: BookingsRepository,
    private readonly venue: VenueReads,
    private readonly saait: SaaitDates,
    private readonly clock: Clock,
  ) {}

  async month({ year, month }: CalendarQuery): Promise<Calendar> {
    const days = bikramSambatMonthDays(year, month);
    const first = days[0] ?? '';
    const last = days.at(-1) ?? first;
    const now = this.clock.now();
    // A shift from the evening before can run past midnight into the month's first day.
    const [halls, shifts, occupants, waiting, saait] = await Promise.all([
      this.venue.hallsInUse(),
      this.venue.shiftsInUse(),
      this.bookings.occupants(addDays(first, -1), last),
      this.bookings.waiting(first, last),
      this.saait.between(first, last),
    ]);
    const states = slotStates(days, halls, shifts, occupants, now);
    const waitingBySlot = new Map<string, number>();

    for (const { slot } of waiting) {
      const key = slotKey(slot.date, slot.hallId, slot.shiftId);

      waitingBySlot.set(key, (waitingBySlot.get(key) ?? 0) + 1);
    }

    return {
      year,
      month,
      today: dateInNepal(now),
      halls: halls.map(({ id, name, partIds }) => ({ id, name, partIds })),
      shifts,
      saaitKnown: saait.known,
      days: days.map((date, index) => ({
        date,
        day: index + 1,
        saait: [...(saait.days.get(date) ?? [])],
        slots: (states.get(date) ?? []).map((slot) => ({
          ...slot,
          heldUntil: slot.heldUntil?.toISOString() ?? null,
          waiting: waitingBySlot.get(slotKey(date, slot.hallId, slot.shiftId)) ?? 0,
        })),
      })),
    };
  }
}
