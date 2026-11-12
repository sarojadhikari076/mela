import { FEE_SCHEDULES, MESSAGE_FEES } from '@mela/pricing';
import { describe, expect, it } from 'vitest';

import {
  overrideState,
  resolveFee,
  resolveHoldDays,
  resolveSmsFees,
  type StoredOverride,
} from './fee-resolution.js';

const NOW = new Date('2026-11-12T12:00:00.000Z');
const hours = (count: number) => new Date(NOW.getTime() + count * 3_600_000);

const override = (patch: Partial<StoredOverride> = {}): StoredOverride => ({
  currency: 'NPR',
  percentBp: 400,
  fixedMinor: 0,
  capMinor: 50_000,
  validFrom: hours(-1),
  validTo: null,
  ...patch,
});

describe('resolveFee', () => {
  it('uses the code’s default where nobody has set anything', () => {
    expect(resolveFee({ currency: 'GBP', overrides: [], platform: {}, now: NOW })).toEqual({
      ...FEE_SCHEDULES.GBP,
      source: 'DEFAULT',
    });
  });

  it('prefers the platform’s setting for that currency to the default', () => {
    const platform = { NPR: { percentBp: 450, fixedMinor: 0, capMinor: 90_000 } };

    expect(resolveFee({ currency: 'NPR', overrides: [], platform, now: NOW })).toEqual({
      percentBp: 450,
      fixedMinor: 0,
      capMinor: 90_000,
      source: 'PLATFORM',
    });
    // Another currency keeps its default.
    expect(resolveFee({ currency: 'GBP', overrides: [], platform, now: NOW }).source).toBe(
      'DEFAULT',
    );
  });

  it('prefers an organisation’s override in force to both', () => {
    const platform = { NPR: { percentBp: 450, fixedMinor: 0, capMinor: 90_000 } };

    expect(
      resolveFee({ currency: 'NPR', overrides: [override()], platform, now: NOW }),
    ).toMatchObject({ percentBp: 400, capMinor: 50_000, source: 'OVERRIDE' });
  });

  it('ignores an override for another currency, one not started and one ended', () => {
    const overrides = [
      override({ currency: 'GBP' }),
      override({ validFrom: hours(1) }),
      override({ validFrom: hours(-5), validTo: hours(-2) }),
      // Its end is exclusive, so at that instant it no longer applies.
      override({ validFrom: hours(-5), validTo: NOW }),
    ];

    expect(resolveFee({ currency: 'NPR', overrides, platform: {}, now: NOW }).source).toBe(
      'DEFAULT',
    );
  });

  it('applies an override from the instant it starts', () => {
    expect(
      resolveFee({
        currency: 'NPR',
        overrides: [override({ validFrom: NOW })],
        platform: {},
        now: NOW,
      }).source,
    ).toBe('OVERRIDE');
  });

  it('refuses a currency with no schedule anywhere, rather than charging nothing', () => {
    expect(() => resolveFee({ currency: 'XXX', overrides: [], platform: {}, now: NOW })).toThrow(
      RangeError,
    );
  });
});

describe('overrideState', () => {
  it('names each stage of an override’s life', () => {
    expect(overrideState(override({ validFrom: hours(1) }), NOW)).toBe('SCHEDULED');
    expect(overrideState(override(), NOW)).toBe('ACTIVE');
    expect(overrideState(override({ validTo: NOW }), NOW)).toBe('ENDED');
  });
});

describe('resolveSmsFees', () => {
  it('takes the platform’s price for a currency, else the code’s', () => {
    expect(resolveSmsFees('NPR', {})).toEqual(MESSAGE_FEES.NPR?.SMS);
    expect(resolveSmsFees('NPR', { NPR: { home: 1_500, abroad: 6_000 } })).toEqual({
      home: 1_500,
      abroad: 6_000,
    });
  });

  it('offers nothing in a currency with no price, rather than texting for free', () => {
    expect(resolveSmsFees('XXX', {})).toBeNull();
  });
});

describe('resolveHoldDays', () => {
  const settings = { holdDaysNew: 7, holdDaysStandard: 2 };

  it('holds a new organiser’s money longer than anyone else’s', () => {
    expect(resolveHoldDays({ trustLevel: 'NEW', payoutHoldDays: null }, settings)).toBe(7);
    expect(resolveHoldDays({ trustLevel: 'STANDARD', payoutHoldDays: null }, settings)).toBe(2);
    expect(resolveHoldDays({ trustLevel: 'TRUSTED', payoutHoldDays: null }, settings)).toBe(2);
  });

  it('lets an organisation’s own hold win, even a shorter one', () => {
    expect(resolveHoldDays({ trustLevel: 'NEW', payoutHoldDays: 0 }, settings)).toBe(0);
  });
});
