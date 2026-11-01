import { describe, expect, it } from 'vitest';

import { isValidPublishTime } from './publish-schedule.js';

const NOW = new Date('2030-01-01T12:00:00Z');
const ENDS_AT = new Date('2030-06-01T12:00:00Z');

describe('isValidPublishTime', () => {
  it.each([
    ['a minute from now', '2030-01-01T12:01:00Z', true],
    ['just before the end', '2030-06-01T11:59:00Z', true],
    ['right now', '2030-01-01T12:00:00Z', false],
    ['in the past', '2029-12-31T12:00:00Z', false],
    ['exactly at the end', '2030-06-01T12:00:00Z', false],
    ['after the end', '2030-06-02T12:00:00Z', false],
  ])('%s', (_name, publishAt, expected) => {
    expect(isValidPublishTime(new Date(publishAt), ENDS_AT, NOW)).toBe(expected);
  });
});
