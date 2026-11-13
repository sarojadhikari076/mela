import { describe, expect, it } from 'vitest';

import { emergencyNumberIn } from './emergency.js';

describe('the emergency number where an event is held', () => {
  it.each([
    ['Asia/Kathmandu', '100'],
    ['Europe/London', '999'],
    ['Australia/Sydney', '000'],
    ['Australia/Perth', '000'],
    ['Pacific/Auckland', '111'],
    ['America/New_York', '911'],
    ['America/Toronto', '911'],
    ['Europe/Berlin', '112'],
  ])('in %s is %s', (timeZone, number) => {
    expect(emergencyNumberIn(timeZone)).toBe(number);
  });

  it.each(['America/Sao_Paulo', 'Asia/Tokyo', 'Asia/Dubai', 'UTC'])(
    'names none in %s, where it is not sure',
    (timeZone) => {
      expect(emergencyNumberIn(timeZone)).toBeNull();
    },
  );
});
