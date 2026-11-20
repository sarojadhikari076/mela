import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { goldenCases, goldenDifferences } from './golden.js';

const golden = JSON.parse(
  readFileSync(new URL('../golden.json', import.meta.url), 'utf8'),
) as Record<string, string>;

describe('the golden file a phone compares on Hermes', () => {
  it('is what this package formats on Node now: run `pnpm --filter @mela/i18n golden` if not', () => {
    expect(goldenCases()).toEqual(golden);
  });

  it('names each case that comes out differently, with both answers', () => {
    expect(goldenDifferences({ ...golden, 'inNepaliDigits 2083': '2083' })).toEqual([
      { name: 'inNepaliDigits 2083', expected: '2083', actual: '२०८३' },
    ]);
  });
});
