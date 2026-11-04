import { describe, expect, it } from 'vitest';

import { trustedProxies } from './client-address.js';

describe('trusted proxies', () => {
  it.each([
    ['', false],
    ['  ', false],
    ['1', 1],
    ['2', 2],
    ['loopback', ['loopback']],
    ['10.0.0.0/8, 172.16.0.0/12', ['10.0.0.0/8', '172.16.0.0/12']],
  ])('reads %j as %j', (value, expected) => {
    expect(trustedProxies(value)).toEqual(expected);
  });
});
