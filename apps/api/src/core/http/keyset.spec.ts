import { describe, expect, it } from 'vitest';

import {
  cappedTotal,
  encodeCursor,
  nextCursorOf,
  seekPage,
  TOTAL_CAP,
  type KeysetColumn,
} from './keyset.js';

const newest: KeysetColumn[] = [
  { field: 'paidAt', dir: 'desc', kind: 'date' },
  { field: 'id', dir: 'desc', kind: 'text' },
];
const row = { paidAt: new Date('2027-01-02T10:00:00.000Z'), id: 'b' };

describe('seekPage', () => {
  it('skips by page number when there is no cursor', () => {
    expect(seekPage({ page: 3, pageSize: 25, after: undefined }, newest)).toEqual({
      where: undefined,
      skip: 50,
      take: 25,
    });
  });

  it('seeks past the last row, and skips nothing, when there is one', () => {
    const after = encodeCursor(row, newest);
    const seek = seekPage({ page: 9, pageSize: 25, after }, newest);

    expect(seek.skip).toBe(0);
    expect(seek.take).toBe(25);
    expect(seek.where).toEqual({
      OR: [
        { AND: [{ paidAt: { lt: new Date('2027-01-02T10:00:00.000Z') } }] },
        { AND: [{ paidAt: new Date('2027-01-02T10:00:00.000Z') }, { id: { lt: 'b' } }] },
      ],
    });
  });

  it('seeks upwards for an ascending sort', () => {
    const asc: KeysetColumn[] = [{ field: 'id', dir: 'asc', kind: 'text' }];
    const after = encodeCursor({ id: 'm' }, asc);

    expect(seekPage({ page: 2, pageSize: 10, after }, asc).where).toEqual({
      OR: [{ AND: [{ id: { gt: 'm' } }] }],
    });
  });

  it.each([
    ['not base64 of JSON', '%%%'],
    ['JSON that is not a list', Buffer.from('{"a":1}').toString('base64url')],
    [
      'a list of the wrong length',
      Buffer.from('["2027-01-02T10:00:00.000Z"]').toString('base64url'),
    ],
    ['a date that is not one', Buffer.from('["soon","b"]').toString('base64url')],
    [
      'a list holding an object',
      Buffer.from('["2027-01-02T10:00:00.000Z",{}]').toString('base64url'),
    ],
  ])(
    'falls back to skipping for %s, so a hand-edited address still opens a page',
    (_why, after) => {
      expect(seekPage({ page: 2, pageSize: 25, after }, newest)).toEqual({
        where: undefined,
        skip: 25,
        take: 25,
      });
    },
  );

  it('does not take a cursor made for a different sort', () => {
    const byId: KeysetColumn[] = [{ field: 'id', dir: 'asc', kind: 'text' }];
    const after = encodeCursor({ id: 'x' }, byId);

    expect(seekPage({ page: 2, pageSize: 25, after }, newest).where).toBeUndefined();
  });
});

describe('nextCursorOf', () => {
  it('names the last row when the page is full, and nothing when it is not', () => {
    const full = [row, { paidAt: new Date('2027-01-01T10:00:00.000Z'), id: 'a' }];

    expect(nextCursorOf(full, 2, newest)).toBe(encodeCursor(full[1] ?? row, newest));
    expect(nextCursorOf(full, 3, newest)).toBeUndefined();
    expect(nextCursorOf([], 2, newest)).toBeUndefined();
  });
});

describe('cappedTotal', () => {
  it('counts exactly up to the cap', () => {
    expect(cappedTotal(0)).toEqual({ total: 0, isTotalCapped: false });
    expect(cappedTotal(TOTAL_CAP)).toEqual({ total: TOTAL_CAP, isTotalCapped: false });
  });

  it('is a floor past it, which the count read one row beyond to learn', () => {
    expect(cappedTotal(TOTAL_CAP + 1)).toEqual({ total: TOTAL_CAP, isTotalCapped: true });
  });
});
