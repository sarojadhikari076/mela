import { describe, expect, it } from 'vitest';

import { decodeCursor, encodeCursor } from './listing-cursor.js';

const id = '0194f3a2-7b1c-7d2e-8f3a-1b2c3d4e5f60';

describe('listing cursor', () => {
  it('reads back what it wrote', () => {
    const cursor = { startsAt: new Date('2027-03-20T12:15:00.000Z'), id };

    expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
  });

  it('is opaque, so nobody reads a date out of the address', () => {
    expect(encodeCursor({ startsAt: new Date('2027-03-20T12:15:00.000Z'), id })).not.toMatch(
      /2027|~/,
    );
  });

  it.each([
    ['nothing', ''],
    ['no id', Buffer.from('2027-03-20T12:15:00.000Z').toString('base64url')],
    ['not a date', Buffer.from(`soon~${id}`).toString('base64url')],
    ['not an id', Buffer.from('2027-03-20T12:15:00.000Z~42').toString('base64url')],
    ['extra parts', Buffer.from(`2027-03-20T12:15:00.000Z~${id}~x`).toString('base64url')],
  ])('refuses %s', (_, cursor) => {
    expect(() => decodeCursor(cursor)).toThrow(expect.objectContaining({ code: 'INVALID_CURSOR' }));
  });
});
