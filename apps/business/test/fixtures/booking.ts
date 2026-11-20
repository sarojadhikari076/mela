import type { BookingList, BookingRow, BookingView } from '@mela/contracts';

import { EVENING, MANGSIR, MORNING, SHUBHA } from './calendar';

export const MAGAR_ID = '019a0000-0000-7000-8000-000000000011';

/** A visit to see the hall, tomorrow at eleven. */
export const VISIT = {
  id: '019a0000-0000-7000-8000-000000000021',
  kind: 'VISIT',
  at: '2026-11-22T05:15:00.000Z',
  note: '',
  doneAt: null,
} as const satisfies BookingView['appointments'][number];

/** An enquiry logged from a call, with a number, a visit booked and a slot it waits on. */
export const MAGAR: BookingView = {
  id: MAGAR_ID,
  status: 'ENQUIRY',
  familyName: 'Magar family',
  phone: '+9779851000077',
  occasion: 'WEDDING',
  source: 'CALL',
  guests: 350,
  slot: null,
  heldUntil: null,
  lapsedAt: null,
  createdAt: '2026-11-20T23:25:00.000Z',
  notes: 'Wants the garden for photos',
  cancelledAt: null,
  cancelReason: null,
  appointments: [VISIT],
  waitlist: [
    {
      id: '019a0000-0000-7000-8000-000000000031',
      bookingId: MAGAR_ID,
      familyName: 'Magar family',
      phone: '+9779851000077',
      hallId: SHUBHA,
      shiftId: EVENING,
      date: '2026-11-26',
      freedAt: '2026-11-21T03:00:00.000Z',
      createdAt: '2026-11-20T23:30:00.000Z',
    },
  ],
  quote: null,
  totalMinor: null,
  advanceMinor: null,
  phoneVerifiedAt: null,
  cancellation: null,
};

/** The same family holding Shubha Hall's morning, not yet agreed. */
export const MAGAR_HELD: BookingView = {
  ...MAGAR,
  status: 'HELD',
  slot: { hallId: SHUBHA, shiftId: MORNING, date: '2026-12-03' },
  heldUntil: '2026-11-24T12:15:00.000Z',
};

/** The venue's halls and shifts, as the calendar fixture has them. */
export const SETUP_NAMES = { halls: MANGSIR.halls, shifts: MANGSIR.shifts };

const row = (booking: BookingView, extra: Partial<BookingRow> = {}): BookingRow => ({
  id: booking.id,
  status: booking.status,
  familyName: booking.familyName,
  phone: booking.phone,
  occasion: booking.occasion,
  source: booking.source,
  guests: booking.guests,
  slot: booking.slot,
  heldUntil: booking.heldUntil,
  lapsedAt: booking.lapsedAt,
  createdAt: booking.createdAt,
  totalMinor: null,
  dueMinor: null,
  ...extra,
});

/** A page of two: an enquiry with no date, and a confirmed booking with Rs 50,000 due. */
export const PAGE: BookingList = {
  items: [
    row(MAGAR),
    row(
      {
        ...MAGAR_HELD,
        id: '019a0000-0000-7000-8000-000000000012',
        status: 'CONFIRMED',
        familyName: 'KC family',
      },
      { totalMinor: 15_000_000, dueMinor: 5_000_000 },
    ),
  ],
  page: 1,
  pageSize: 25,
  total: 2,
  counts: { ALL: 2, ENQUIRY: 1, HELD: 0, CONFIRMED: 1, COMPLETED: 0, CANCELLED: 0 },
  currency: 'NPR',
};
