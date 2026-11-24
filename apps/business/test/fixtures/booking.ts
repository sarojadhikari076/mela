import type {
  BookingList,
  BookingMoney,
  BookingRow,
  BookingView,
  QuoteView,
} from '@mela/contracts';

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
  currency: 'NPR',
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
  currency: booking.currency,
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

/** Standard for 300 on a saait day with the stage decorated, open: not yet accepted. */
export const QUOTE: QuoteView = {
  id: '019a0000-0000-7000-8000-000000000041',
  input: {
    packageId: '019a0000-0000-7000-8000-000000000051',
    plates: 300,
    addOns: [],
    discountMinor: 0,
  },
  lines: [
    {
      kind: 'PLATES',
      name: 'Standard',
      quantity: 300,
      unitMinor: 243_800,
      amountMinor: 73_140_000,
    },
    {
      kind: 'ADD_ON',
      name: 'Stage decoration',
      quantity: 1,
      unitMinor: 3_500_000,
      amountMinor: 3_500_000,
    },
  ],
  plates: 300,
  minimumPlates: 300,
  hallIncluded: true,
  peakName: 'Saait dates',
  totalMinor: 76_640_000,
  vatMinor: 8_817_000,
  vatRateBp: 1_300,
  advanceMinor: 22_992_000,
  currency: 'NPR',
  createdAt: '2026-11-21T00:00:00.000Z',
  textedAt: null,
  acceptedAt: null,
  acceptedInPerson: false,
  link: 'http://localhost:3000/ne/q/019a0000-0000-7000-8000-000000000041#token',
};

/** Held with an open quote, for the venue to share. */
export const MAGAR_QUOTED: BookingView = { ...MAGAR_HELD, quote: QUOTE };

/** The family agreed in person: the quote's total and advance are the booking's now (P1e). */
export const MAGAR_AGREED: BookingView = {
  ...MAGAR_HELD,
  quote: { ...QUOTE, acceptedAt: '2026-11-21T00:10:00.000Z', acceptedInPerson: true },
  totalMinor: QUOTE.totalMinor,
  advanceMinor: QUOTE.advanceMinor,
};

const instalment = (
  stage: 'ADVANCE' | 'BALANCE',
  payer: string,
  amountMinor: number,
  extra: Partial<BookingMoney['instalments'][number]> = {},
): BookingMoney['instalments'][number] => ({
  id: `019a0000-0000-7000-8000-0000000000${stage === 'ADVANCE' ? '6' : '7'}${payer.length}`,
  stage,
  sequence: stage === 'ADVANCE' ? 1 : 2,
  dueOn: stage === 'ADVANCE' ? '2026-11-21' : '2026-11-26',
  payer,
  amountMinor,
  paidMinor: 0,
  dueMinor: amountMinor,
  overdue: false,
  ...extra,
});

/** Ram's advance, paid in cash and seen, with its receipt. */
export const MAGAR_PAYMENT: BookingMoney['payments'][number] = {
  id: '019a0000-0000-7000-8000-000000000081',
  amountMinor: 13_795_200,
  method: 'CASH',
  payer: 'Ram Magar',
  reference: null,
  venueBillNumber: null,
  status: 'CONFIRMED',
  receivedByName: 'Admin',
  recordedAt: '2026-11-21T01:00:00.000Z',
  confirmedByName: 'Admin',
  confirmedAt: '2026-11-21T01:05:00.000Z',
  voidedAt: null,
  voidReason: null,
  receipt: {
    id: '019a0000-0000-7000-8000-000000000091',
    number: '2083/84-0007',
    issuedAt: '2026-11-21T01:05:00.000Z',
    voided: false,
    link: 'http://localhost:3000/ne/r/019a0000-0000-7000-8000-000000000091#token',
  },
};

/** The agreed booking's money: split 60/40, Ram's advance paid in cash and seen. */
export const MAGAR_MONEY: BookingMoney = {
  currency: 'NPR',
  totalMinor: QUOTE.totalMinor,
  instalments: [
    instalment('ADVANCE', 'Ram Magar', 13_795_200, { paidMinor: 13_795_200, dueMinor: 0 }),
    instalment('ADVANCE', 'Sita Magar', 9_196_800, { overdue: true }),
    instalment('BALANCE', 'Ram Magar', 32_188_800),
    instalment('BALANCE', 'Sita Magar', 21_459_200),
  ],
  paidMinor: 13_795_200,
  dueMinor: 62_844_800,
  overdueMinor: 9_196_800,
  overpaidMinor: 0,
  waitingMinor: 0,
  advanceCovered: false,
  payments: [MAGAR_PAYMENT],
};

/** No schedule or payments yet. */
export const NO_MONEY: BookingMoney = {
  currency: 'NPR',
  totalMinor: null,
  instalments: [],
  paidMinor: 0,
  dueMinor: 0,
  overdueMinor: 0,
  overpaidMinor: 0,
  waitingMinor: 0,
  advanceCovered: false,
  payments: [],
};
