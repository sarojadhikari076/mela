import { describe, expect, it } from 'vitest';

import {
  combinationProblem,
  isPartOfAnother,
  sameParts,
  type HallParts,
} from './hall-combination.js';

/** Utsav's halls: two single halls, A and B, and the Grand hall that joins them. */
const HALLS: HallParts[] = [
  { id: 'a', partIds: [] },
  { id: 'b', partIds: [] },
  { id: 'garden', partIds: [] },
  { id: 'grand', partIds: ['a', 'b'] },
];

describe('combining halls', () => {
  it('lets a single hall stand on nothing, new or not', () => {
    expect(combinationProblem(null, [], HALLS)).toBeNull();
    expect(combinationProblem('a', [], HALLS)).toBeNull();
  });

  it('lets a new or a single hall be made of single halls of the venue', () => {
    expect(combinationProblem(null, ['a', 'garden'], HALLS)).toBeNull();
    expect(combinationProblem('garden', ['a', 'b'], HALLS)).toBeNull();
    expect(combinationProblem('grand', ['a', 'b', 'garden'], HALLS)).toBeNull();
  });

  it('refuses a hall as its own part', () => {
    expect(combinationProblem('garden', ['garden', 'a'], HALLS)).toBe('PART_IS_ITSELF');
  });

  it('refuses a part that isn’t one of the venue’s halls in use', () => {
    expect(combinationProblem(null, ['a', 'another-venues-hall'], HALLS)).toBe('PART_NOT_FOUND');
  });

  it('refuses a combined hall as a part, so a booking blocks physical rooms only', () => {
    expect(combinationProblem(null, ['grand', 'garden'], HALLS)).toBe('PART_IS_COMBINED');
  });

  it('refuses to combine a hall another combined hall stands on', () => {
    expect(combinationProblem('a', ['b', 'garden'], HALLS)).toBe('HALL_IS_A_PART');
  });
});

describe('archiving a hall', () => {
  it('is held back while a combined hall stands on it', () => {
    expect(isPartOfAnother('a', HALLS)).toBe(true);
    expect(isPartOfAnother('garden', HALLS)).toBe(false);
    expect(isPartOfAnother('grand', HALLS)).toBe(false);
  });
});

describe('whether a change moves a hall’s parts', () => {
  it('reads the same halls in any order as no change, and any other set as one', () => {
    expect(sameParts(['a', 'b'], ['b', 'a'])).toBe(true);
    expect(sameParts([], [])).toBe(true);
    expect(sameParts(['a', 'b'], ['a', 'garden'])).toBe(false);
    expect(sameParts(['a', 'b'], ['a', 'b', 'garden'])).toBe(false);
    expect(sameParts([], ['a', 'b'])).toBe(false);
  });
});
