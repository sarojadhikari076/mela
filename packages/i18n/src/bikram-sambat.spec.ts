import { afterEach, describe, expect, it } from 'vitest';

import { bikramSambatFor, formatEventStart, withBikramSambat } from './bikram-sambat.js';

const NEPAL = { timeZone: 'Asia/Kathmandu' };

/**
 * Decision 439. Every expected date here is one Nepal published: New Year 2082 and 2083 from the
 * national celebrations, and Dashain's and Tihar's days from Hamro Patro's holiday list. They pin
 * the calendar library's table, so a release that moves a month fails here, not on a ticket.
 */
describe('bikramSambatFor', () => {
  it('gives the day Nepal published for New Year, Dashain and Tihar', () => {
    expect(bikramSambatFor('2025-04-14T06:00:00Z', NEPAL)).toBe('1 Baisakh 2082 BS');
    expect(bikramSambatFor('2025-10-02T06:00:00Z', NEPAL)).toBe('16 Asoj 2082 BS');
    expect(bikramSambatFor('2025-10-20T06:00:00Z', NEPAL)).toBe('3 Kartik 2082 BS');
    expect(bikramSambatFor('2026-04-14T06:00:00Z', NEPAL)).toBe('1 Baisakh 2083 BS');
  });

  it('writes it in Nepali, with Nepali digits, as a Nepali calendar does', () => {
    expect(bikramSambatFor('2026-04-14T06:00:00Z', { ...NEPAL, language: 'ne' })).toBe(
      '१ बैशाख २०८३',
    );
    expect(bikramSambatFor('2025-10-02T06:00:00Z', { ...NEPAL, language: 'ne' })).toBe(
      '१६ असोज २०८२',
    );
  });

  it('takes the day in Nepal, not in UTC: midnight there is already the next day', () => {
    // 18:15 UTC on 13 April is 00:00 on the 14th in Kathmandu, which is 5 hours 45 ahead.
    expect(bikramSambatFor('2026-04-13T18:15:00Z', NEPAL)).toBe('1 Baisakh 2083 BS');
    expect(bikramSambatFor('2026-04-13T18:14:00Z', NEPAL)).not.toBe('1 Baisakh 2083 BS');
  });

  it('is used only for a time in Nepal, where people date things by it', () => {
    expect(bikramSambatFor('2026-04-14T06:00:00Z', { timeZone: 'Europe/London' })).toBeNull();
    expect(bikramSambatFor('2026-04-14T06:00:00Z', { timeZone: 'Australia/Sydney' })).toBeNull();
  });

  it('says nothing for a day beyond the calendar it knows, rather than guess', () => {
    expect(bikramSambatFor('2045-01-01T06:00:00Z', NEPAL)).toBeNull();
  });
});

/**
 * The machine's own timezone must not matter: the server runs in UTC and a buyer's browser
 * anywhere, and both render the same page.
 */
describe('wherever it runs', () => {
  const machine = process.env.TZ;

  afterEach(() => {
    process.env.TZ = machine;
  });

  it.each(['Pacific/Kiritimati', 'Pacific/Pago_Pago', 'Asia/Kathmandu', 'UTC'])(
    'gives the same day on a machine in %s',
    (zone) => {
      process.env.TZ = zone;

      expect(bikramSambatFor('2026-04-13T18:15:00Z', NEPAL)).toBe('1 Baisakh 2083 BS');
    },
  );
});

describe('formatEventStart', () => {
  it("adds Nepal's date to an event in Nepal, after the AD one", () => {
    expect(formatEventStart('2026-04-14T12:15:00Z', NEPAL)).toBe(
      'Tue, 14 Apr 2026, 18:00 · 1 Baisakh 2083 BS',
    );
  });

  it('leaves an event anywhere else as it was', () => {
    expect(formatEventStart('2027-07-02T17:00:00Z', { timeZone: 'Europe/London' })).toBe(
      'Fri, 2 Jul 2027, 18:00',
    );
  });
});

describe('withBikramSambat', () => {
  it("adds Nepal's date to whatever already says the day, only in Nepal", () => {
    expect(withBikramSambat('Tue, 14 Apr 2026', '2026-04-14T06:00:00Z', NEPAL)).toBe(
      'Tue, 14 Apr 2026 · 1 Baisakh 2083 BS',
    );
    expect(
      withBikramSambat('Tue, 14 Apr 2026', '2026-04-14T06:00:00Z', { timeZone: 'Europe/London' }),
    ).toBe('Tue, 14 Apr 2026');
  });
});
