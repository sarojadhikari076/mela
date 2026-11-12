import { FEATURES } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import { resolveFeatures } from './features.js';

describe('resolveFeatures', () => {
  it('leaves everything on that nobody has switched off', () => {
    expect(Object.values(resolveFeatures({}, {}))).toEqual(FEATURES.map(() => true));
  });

  it('switches a feature off for everyone from the platform', () => {
    expect(resolveFeatures({}, { sms: false })).toMatchObject({ sms: false, boxOffice: true });
  });

  it('lets an organisation’s own switch win, on or off', () => {
    expect(resolveFeatures({ sms: true }, { sms: false }).sms).toBe(true);
    expect(resolveFeatures({ guestLists: false }, {}).guestLists).toBe(false);
  });
});
