import { isGsmText, smsSegments } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import { codeSms, lookupCodeSms, signInCodeSms, ticketsSms } from './sms.js';

/** As long as an event's name can be (`EVENT_NAME_MAX_LENGTH`). */
const LONGEST_NAME = 'The Kathmandu Valley Winter Music and Food Festival '.repeat(3).slice(0, 150);
const URL = 'melatickets.com/ne/orders/ML-ABC123#Xq3kP9fWm2LcRt7Z';
/** An English buyer's link, which has no language in its path. */
const EN_URL = 'melatickets.com/orders/ML-ABC123#Xq3kP9fWm2LcRt7Z';

describe('ticketsSms', () => {
  it('fits one SMS in English, even with the longest name', () => {
    const text = ticketsSms({
      language: 'en',
      eventName: LONGEST_NAME,
      ticketCount: 12,
      when: 'Sat 6 Dec, 7:00 pm',
      url: URL,
    });

    expect(isGsmText(text)).toBe(true);
    expect(smsSegments(text)).toBe(1);
    expect(text).toContain(URL);
    expect(text).toContain('...');
  });

  it('keeps a short name whole', () => {
    expect(
      ticketsSms({
        language: 'en',
        eventName: 'Dhun Live Night',
        ticketCount: 2,
        when: 'Sat 6 Dec, 7:00 pm',
        url: URL,
      }),
    ).toBe(`Mela: 2 tickets for Dhun Live Night, Sat 6 Dec, 7:00 pm. Show at the door: ${URL}`);
  });

  it('says one ticket in the singular', () => {
    expect(
      ticketsSms({ language: 'en', eventName: 'Dhun', ticketCount: 1, when: 'Sat', url: URL }),
    ).toMatch(/^Mela: 1 ticket for Dhun/);
  });

  it('turns curly quotes and dashes into plain ones, so English stays one SMS', () => {
    const text = ticketsSms({
      language: 'en',
      eventName: 'Dhun – Live at Sharma’s',
      ticketCount: 2,
      when: 'Sat',
      url: URL,
    });

    expect(text).toContain("Dhun - Live at Sharma's");
    expect(isGsmText(text)).toBe(true);
  });

  it('keeps a date written with a middle dot and narrow spaces to one plain SMS', () => {
    const text = ticketsSms({
      language: 'en',
      eventName: 'Dhun Nights: Kathmandu',
      ticketCount: 2,
      when: 'Sat, 20 Mar 2027, 6:00\u202fpm · 6 Chaitra 2083 BS',
      url: EN_URL,
    });

    expect(isGsmText(text)).toBe(true);
    expect(smsSegments(text)).toBe(1);
    expect(text).toContain('Dhun Nights: Kathmandu');
    expect(text).toContain('6:00 pm - 6 Chaitra 2083 BS');
  });

  it('fits two SMS in Nepali, even with the longest name', () => {
    const text = ticketsSms({
      language: 'ne',
      eventName: LONGEST_NAME,
      ticketCount: 12,
      when: 'शनिबार ६ डिसेम्बर, मंसिर २०',
      url: URL,
    });

    expect(smsSegments(text)).toBeLessThanOrEqual(2);
    expect(text).toContain(URL);
  });

  it('holds a Devanagari name to two SMS in English too', () => {
    const text = ticketsSms({
      language: 'en',
      eventName: 'धुन लाइभ '.repeat(15),
      ticketCount: 2,
      when: 'Sat 6 Dec',
      url: URL,
    });

    expect(smsSegments(text)).toBeLessThanOrEqual(2);
  });
});

describe('codeSms', () => {
  it('fits one SMS in English and keeps the code whole', () => {
    const text = codeSms({ language: 'en', eventName: LONGEST_NAME, code: '048213' });

    expect(smsSegments(text)).toBe(1);
    expect(text).toMatch(/^048213 is your Mela code for /);
  });

  it('fits two SMS in Nepali, with the code in digits a keypad can type', () => {
    const text = codeSms({ language: 'ne', eventName: LONGEST_NAME, code: '048213' });

    expect(smsSegments(text)).toBeLessThanOrEqual(2);
    expect(text.startsWith('048213 ')).toBe(true);
  });
});

describe('lookupCodeSms', () => {
  const PURPOSES = ['tickets', 'privacy', 'erasure', 'family', 'account'] as const;

  it.each(PURPOSES)('fits one plain SMS in English, for %s', (purpose) => {
    const text = lookupCodeSms({ language: 'en', code: '048213', purpose, minutes: 15 });

    expect(isGsmText(text)).toBe(true);
    expect(smsSegments(text)).toBe(1);
    expect(text.startsWith('048213 ')).toBe(true);
  });

  it.each(PURPOSES)(
    'fits two SMS in Nepali, for %s, with the code in digits a keypad types',
    (purpose) => {
      const text = lookupCodeSms({ language: 'ne', code: '048213', purpose, minutes: 15 });

      expect(smsSegments(text)).toBeLessThanOrEqual(2);
      expect(text.startsWith('048213 ')).toBe(true);
    },
  );

  it('says how long it works for', () => {
    expect(
      lookupCodeSms({ language: 'en', code: '048213', purpose: 'tickets', minutes: 15 }),
    ).toContain('15 minutes');
  });
});

describe('signInCodeSms', () => {
  it('fits one plain SMS in English and two in Nepali, the code first', () => {
    const english = signInCodeSms({ language: 'en', code: '048213', minutes: 10 });
    const nepali = signInCodeSms({ language: 'ne', code: '048213', minutes: 10 });

    expect(isGsmText(english)).toBe(true);
    expect(smsSegments(english)).toBe(1);
    expect(smsSegments(nepali)).toBeLessThanOrEqual(2);
    expect(english).toMatch(/^048213 .*sign in.*10 minutes/);
    expect(nepali.startsWith('048213 ')).toBe(true);
  });
});
