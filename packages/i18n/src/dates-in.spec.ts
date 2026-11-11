import { describe, expect, it } from 'vitest';

import { formatDateIn, formatDateTimeIn, formatLongDateIn, formatTimeIn } from './dates-in.js';

const AT = '2026-04-14T17:00:00Z';
const LONDON = { timeZone: 'Europe/London' };

describe('a record’s date in the reader’s language', () => {
  it('writes English as the dashboard always has', () => {
    expect(formatDateIn(AT, { ...LONDON, language: 'en' })).toBe('14 Apr 2026');
    expect(formatLongDateIn(AT, { ...LONDON, language: 'en' })).toBe('Tue, 14 Apr 2026');
    expect(formatTimeIn(AT, { ...LONDON, language: 'en' })).toBe('18:00');
    expect(formatDateTimeIn(AT, { ...LONDON, language: 'en' })).toBe('14 Apr 2026, 18:00 BST');
  });

  it('writes Nepali in Nepal’s order and digits, the zone as English writes it', () => {
    expect(formatDateIn(AT, { ...LONDON, language: 'ne' })).toBe('२०२६ अप्रिल १४');
    expect(formatLongDateIn(AT, { ...LONDON, language: 'ne' })).toBe('२०२६ अप्रिल १४, मङ्गल');
    expect(formatTimeIn(AT, { ...LONDON, language: 'ne' })).toBe('१८:००');
    expect(formatDateTimeIn(AT, { ...LONDON, language: 'ne' })).toBe('२०२६ अप्रिल १४, १८:०० BST');
  });

  it('reads the UK’s clock when no zone is given', () => {
    expect(formatDateIn('2026-12-31T23:30:00Z', { language: 'en' })).toBe('31 Dec 2026');
  });
});
