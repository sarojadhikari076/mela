import { describe, expect, it } from 'vitest';

import { addressBeyond, trustedProxies } from './client-address.js';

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

describe('the address beyond the trusted proxies', () => {
  it.each([
    // Browser, then the Next host, with the API's edge trusted: the browser.
    ['203.0.113.7, 76.76.21.9', 1, '203.0.113.7'],
    // Whatever a client put first is further back than anyone is believed.
    ['10.9.9.9, 203.0.113.7, 76.76.21.9', 1, '203.0.113.7'],
    ['203.0.113.7', 0, '203.0.113.7'],
    ['2001:db8::1, 76.76.21.9', 1, '2001:db8::1'],
    // Nothing that far back, or nothing that is an address.
    ['76.76.21.9', 1, null],
    ['not-an-address, 76.76.21.9', 1, null],
    [undefined, 1, null],
    ['', 0, null],
  ])('reads %j behind %i as %j', (forwardedFor, hops, expected) => {
    expect(addressBeyond(forwardedFor, hops)).toBe(expected);
  });
});
