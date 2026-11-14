import { describe, expect, it } from 'vitest';

import { errorReportDataCollection } from './error-reporting.js';

/** Every setting, however deep: each has to say "collect nothing". */
function leaves(value: unknown): unknown[] {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return Object.values(value).flatMap(leaves);
  }

  return [value];
}

describe('what an error report may carry', () => {
  it('collects nothing about a person, in any category', () => {
    // The one number is how many lines of source code surround a frame, which is not about anyone.
    const { frameContextLines, ...aboutPeople } = errorReportDataCollection();
    const settings = leaves(aboutPeople);

    expect(frameContextLines).toBeGreaterThanOrEqual(0);

    expect(settings.length).toBeGreaterThan(10);
    expect(
      settings.every(
        (setting) => setting === false || (Array.isArray(setting) && setting.length === 0),
      ),
    ).toBe(true);
  });
});
