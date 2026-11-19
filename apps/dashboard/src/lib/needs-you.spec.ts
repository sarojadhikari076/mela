import type { BookingSummary, ForwardBook, WaitlistEntryView } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import { needsYou } from './needs-you';

const SLOT = {
  hallId: '00000000-0000-4000-8000-000000000001',
  shiftId: '00000000-0000-4000-8000-000000000002',
  date: '2026-11-26',
};

const booking = (id: string, familyName: string, status: BookingSummary['status']) =>
  ({
    id,
    status,
    familyName,
    phone: null,
    occasion: 'WEDDING',
    source: 'CALL',
    guests: null,
    slot: status === 'ENQUIRY' ? null : SLOT,
    heldUntil: status === 'HELD' ? '2026-11-20T12:15:00.000Z' : null,
    lapsedAt: null,
    createdAt: '2026-11-01T00:00:00.000Z',
  }) satisfies BookingSummary;

const waiting = (bookingId: string, familyName: string, freed: boolean) =>
  ({
    id: `w-${bookingId}`,
    bookingId,
    familyName,
    phone: null,
    ...SLOT,
    freedAt: freed ? '2026-11-19T00:00:00.000Z' : null,
    createdAt: '2026-11-01T00:00:00.000Z',
  }) satisfies WaitlistEntryView;

const listOf = <Item>(items: Item[]) => ({ count: items.length, items });

describe('who needs a call (decision 824)', () => {
  it('lists a family once, by its most urgent reason', () => {
    const book: Pick<ForwardBook, 'lapsing' | 'enquiries' | 'waitlist'> = {
      lapsing: listOf([booking('lama', 'Lama family', 'HELD')]),
      enquiries: listOf([
        booking('rai', 'Rai family', 'ENQUIRY'),
        booking('pandey', 'Pandey family', 'ENQUIRY'),
      ]),
      waitlist: listOf([
        waiting('lama', 'Lama family', false),
        waiting('pandey', 'Pandey family', true),
        waiting('thapa', 'Thapa family', false),
      ]),
    };

    expect(needsYou(book).map(({ familyName, reason }) => [familyName, reason])).toEqual([
      ['Lama family', 'lapsing'],
      ['Pandey family', 'freed'],
      ['Rai family', 'enquiry'],
      ['Thapa family', 'waiting'],
    ]);
  });

  it('is empty when nothing needs a call', () => {
    expect(needsYou({ lapsing: listOf([]), enquiries: listOf([]), waitlist: listOf([]) })).toEqual(
      [],
    );
  });
});
