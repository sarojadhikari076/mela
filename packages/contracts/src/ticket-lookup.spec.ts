import { describe, expect, it } from 'vitest';

import { isHomeNumber } from './phone.js';
import {
  lookupContactOf,
  requestTicketLookupSchema,
  verifyTicketLookupSchema,
} from './ticket-lookup.js';

describe('a lookup names exactly one contact', () => {
  it('takes an email, in lower case', () => {
    expect(requestTicketLookupSchema.parse({ email: ' Ada@Example.com ' })).toEqual({
      email: 'ada@example.com',
    });
  });

  it('takes a mobile as typed, with its country, for the API to read', () => {
    expect(
      requestTicketLookupSchema.parse({ phone: '981-234 5678', country: 'NP', language: 'ne' }),
    ).toEqual({ phone: '9812345678', country: 'NP', language: 'ne' });
  });

  it('refuses both, neither, a mobile without its country, and a country Mela does not text', () => {
    const refused = [
      { email: 'ada@example.com', phone: '9812345678', country: 'NP' },
      {},
      { phone: '9812345678' },
      { phone: '9812345678', country: 'IN' },
      { phone: 'call me', country: 'GB' },
    ];

    for (const body of refused) {
      expect(requestTicketLookupSchema.safeParse(body).success).toBe(false);
    }
  });

  it('gives back the one contact a request names', () => {
    expect(lookupContactOf(requestTicketLookupSchema.parse({ email: 'ada@example.com' }))).toEqual({
      email: 'ada@example.com',
    });
    expect(
      lookupContactOf(requestTicketLookupSchema.parse({ phone: '9812345678', country: 'NP' })),
    ).toEqual({ phone: '9812345678', country: 'NP' });
  });

  it('takes a texted code of digits as it takes an emailed one', () => {
    expect(
      verifyTicketLookupSchema.parse({ phone: '07700900123', country: 'GB', code: ' 048213 ' }),
    ).toEqual({ phone: '07700900123', country: 'GB', code: '048213' });
  });
});

describe('isHomeNumber', () => {
  it('is the event currency’s own country', () => {
    expect(isHomeNumber('+9779812345678', 'NPR')).toBe(true);
    expect(isHomeNumber('+447700900123', 'NPR')).toBe(false);
    expect(isHomeNumber('+447700900123', 'GBP')).toBe(true);
    expect(isHomeNumber('+61412345678', 'AUD')).toBe(true);
    expect(isHomeNumber('+61412345678', 'GBP')).toBe(false);
  });

  it('is never home in a currency with no country of its own', () => {
    expect(isHomeNumber('+9779812345678', 'USD')).toBe(false);
  });
});
