import type { FamilyBooking } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import { familyFailure, shortPhone } from './family-access.js';
import { writeEntry, type TableBook } from './gift-table.js';
import { beforeOpening, giftsAccess, openedTable, type TableAsk } from './table-opening.js';

const NOW = new Date('2026-12-05T13:00:00.000Z');
const HOUR_MS = 3_600_000;
const HOST = '9779841000001';
const WRITER = '9779851000009';
const tokenOf = (digits: string) => `1765000000.${digits}.tag`;

const book = (writer: string, reachedAt = NOW): TableBook =>
  writeEntry(
    {
      bookingId: 'b1',
      writer,
      function: {
        familyName: 'Shrestha family',
        venueName: 'Utsav',
        date: null,
        occasion: 'WEDDING',
      },
      reachedAt: reachedAt.toISOString(),
      entries: [],
    },
    { giver: 'Karki', method: 'CASH', amountMinor: 500_100, note: null },
    'k1',
    reachedAt,
  );

function booking(overrides: Partial<FamilyBooking> = {}): FamilyBooking {
  return {
    id: 'b1',
    venueName: 'Utsav',
    familyName: 'Shrestha family',
    occasion: 'WEDDING',
    status: 'CONFIRMED',
    date: '2026-12-15',
    hallName: 'Grand Hall',
    shiftName: 'Evening',
    startMinute: 1_020,
    endMinute: 1_320,
    access: { role: 'DELEGATE', name: 'Writer', permissions: ['GIFT_TABLE'] },
    plates: 650,
    money: null,
    delegates: null,
    headcount: {
      households: 0,
      invited: 0,
      answered: 0,
      coming: 0,
      awaiting: 0,
      awaitingInvited: 0,
      guaranteeBy: null,
      isOpen: true,
      arrived: null,
    },
    ...overrides,
  };
}

const ask = (writer: string, mine: TableBook | null = null): TableAsk => ({
  token: tokenOf(writer),
  writer,
  mine,
});

describe('who may open the gift table', () => {
  it('asks for a number first', () => {
    expect(beforeOpening(null, null)).toMatchObject({ opening: { state: 'gate' } });
  });

  it('keeps another number out while the gifts it wrote are still to send', () => {
    expect(beforeOpening(tokenOf(HOST), book(WRITER))).toMatchObject({
      opening: { state: 'otherWriter', waiting: 1 },
    });
  });

  it('asks Mela about the number’s own book, and nobody else’s', () => {
    const mine = book(WRITER);

    expect(beforeOpening(tokenOf(WRITER), mine)).toEqual(ask(WRITER, mine));
  });

  it('opens for the table or the ledger at an agreed function, and for nobody else', () => {
    const open = (permissions: FamilyBooking['access']['permissions']) =>
      openedTable(
        { booking: booking({ access: { role: 'DELEGATE', name: 'W', permissions } }) },
        ask(WRITER),
        NOW,
      ).opening.state;

    expect(open(['GIFT_TABLE'])).toBe('ready');
    expect(open(['GIFTS'])).toBe('ready');
    expect(open(['MONEY', 'GUESTS'])).toBe('notAllowed');
  });

  it('stays shut before the booking is agreed', () => {
    expect(
      openedTable({ booking: booking({ status: 'HELD' }) }, ask(WRITER), NOW).opening.state,
    ).toBe('closed');
  });

  it('keeps the phone’s gifts when Mela answers, and counts the window from now', () => {
    const mine = book(WRITER, new Date(NOW.getTime() - 5 * HOUR_MS));
    const opened = openedTable({ booking: booking() }, ask(WRITER, mine), NOW);

    expect(opened.book?.entries).toEqual(mine.entries);
    expect(opened.book?.reachedAt).toBe(NOW.toISOString());
  });

  it('writes with no signal for twelve hours from Mela’s last answer, and no longer', () => {
    const recent = book(WRITER, new Date(NOW.getTime() - 11 * HOUR_MS));
    const stale = book(WRITER, new Date(NOW.getTime() - 13 * HOUR_MS));

    expect(openedTable({ status: null }, ask(WRITER, recent), NOW)).toMatchObject({
      opening: { state: 'ready' },
      isOnline: false,
    });
    expect(openedTable({ status: null }, ask(WRITER, stale), NOW).opening.state).toBe(
      'unreachable',
    );
    expect(openedTable({ status: null }, ask(WRITER), NOW).opening.state).toBe('unreachable');
  });

  it('forgets a refused proof, and only the proof', () => {
    expect(openedTable({ status: 401 }, ask(WRITER, book(WRITER)), NOW)).toEqual({
      opening: { state: 'gate' },
      book: null,
      isOnline: true,
      shouldForget: true,
    });
    expect(openedTable({ status: 404 }, ask(WRITER), NOW).opening.state).toBe('missing');
    expect(openedTable({ status: 500 }, ask(WRITER), NOW).opening.state).toBe('unreachable');
  });

  it('offers the ledger only with GIFTS', () => {
    expect(giftsAccess(['GIFT_TABLE'], 'COMPLETED')).toEqual({
      writes: true,
      readsLedger: false,
      isOpen: true,
    });
    expect(giftsAccess(['MONEY'], 'CONFIRMED')).toMatchObject({ writes: false });
  });
});

describe('a refused call on a family’s page', () => {
  it('asks for the number again, says nothing is there, or says nothing answered', () => {
    expect(familyFailure(401)).toBe('gate');
    expect(familyFailure(403)).toBe('missing');
    expect(familyFailure(404)).toBe('missing');
    expect(familyFailure(503)).toBe('unreachable');
    expect(familyFailure(null)).toBe('unreachable');
  });

  it('shows enough of a number to know whose it is', () => {
    expect(shortPhone('+9779841000001')).toBe('+977 98…0001');
  });
});
