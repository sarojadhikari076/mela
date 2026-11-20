import { describe, expect, it } from 'vitest';

import { adDay, bsDate } from './booking-dates.js';

/** A booking's day in BS with the AD day beside it, in the account's language (decision 730). */
describe('a booking’s day', () => {
  it('writes the AD day in English under an English BS date', () => {
    expect(`${bsDate('2026-11-25', 'en')} (${adDay('2026-11-25', 'en')})`).toBe(
      '9 Mangsir 2083 (Wed 25 Nov)',
    );
  });

  it('writes the AD day in Nepali, digits and month, under a Nepali BS date', () => {
    expect(`${bsDate('2026-11-25', 'ne')} (${adDay('2026-11-25', 'ne')})`).toBe(
      '९ मंसिर २०८३ (बुध २५ नोभेम्बर)',
    );
  });
});
