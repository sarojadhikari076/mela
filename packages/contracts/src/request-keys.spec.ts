import { describe, expect, it } from 'vitest';

import { createRequestKeys, stableSerialise } from './request-keys.js';

const counter = () => {
  let next = 0;

  return () => {
    next += 1;

    return `key-${String(next)}`;
  };
};

describe('createRequestKeys', () => {
  it('gives the same body the same key, so a retry after a lost answer acts once', () => {
    const keyFor = createRequestKeys(counter());

    expect(keyFor({ amountMinor: 5_000, method: 'CASH' })).toBe('key-1');
    expect(keyFor({ amountMinor: 5_000, method: 'CASH' })).toBe('key-1');
  });

  it('gives a changed body a new key, so it is not answered with the first body', () => {
    const keyFor = createRequestKeys(counter());

    expect(keyFor({ amountMinor: 5_000 })).toBe('key-1');
    expect(keyFor({ amountMinor: 6_000 })).toBe('key-2');
  });

  it('keeps the first key for a body the user goes back to', () => {
    const keyFor = createRequestKeys(counter());

    keyFor({ amountMinor: 5_000 });
    keyFor({ amountMinor: 6_000 });

    expect(keyFor({ amountMinor: 5_000 })).toBe('key-1');
  });

  it('ignores the order fields were written in, at any depth', () => {
    const keyFor = createRequestKeys(counter());

    expect(keyFor({ payment: 'CASH', buyer: { a: 1, b: 2 }, lines: [{ q: 1, t: 'x' }] })).toBe(
      keyFor({ lines: [{ t: 'x', q: 1 }], buyer: { b: 2, a: 1 }, payment: 'CASH' }),
    );
  });

  it('tells apart what only an array order or a null changes', () => {
    const keyFor = createRequestKeys(counter());

    expect(keyFor({ lines: ['a', 'b'] })).not.toBe(keyFor({ lines: ['b', 'a'] }));
    expect(keyFor({ reference: null })).not.toBe(keyFor({ reference: '' }));
  });

  it('keeps each form its own keys', () => {
    const make = counter();
    const first = createRequestKeys(make);
    const second = createRequestKeys(make);

    expect(first({ amountMinor: 1 })).not.toBe(second({ amountMinor: 1 }));
  });
});

describe('stableSerialise', () => {
  it('sorts object keys and leaves arrays in order', () => {
    expect(stableSerialise({ b: [2, 1], a: { d: 1, c: null } })).toBe(
      '{"a":{"c":null,"d":1},"b":[2,1]}',
    );
  });
});
