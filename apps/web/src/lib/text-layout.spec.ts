import { describe, expect, it } from 'vitest';

import { clampLines, fallbackRuns, firstSentence, placeOutline, wrapWords } from './text-layout';

/** A face with only Latin, and one with only Devanagari and the danda, as the cards' are. */
const LATIN = 0;
const DEVANAGARI = 1;
const covers = (face: number, codePoint: number) =>
  face === LATIN ? codePoint < 0x0900 : codePoint >= 0x0900 && codePoint <= 0x097f;

/** One unit a character, so a test can count the width it expects. */
const byLength = (line: string) => line.length;

describe('choosing a face for each character, as a browser does', () => {
  it('sets Latin, spaces and commas in the first face and Devanagari in the one behind it', () => {
    expect(fallbackRuns('Khalti, eSewa र कार्ड', 2, covers)).toEqual([
      { face: LATIN, text: 'Khalti, eSewa ' },
      { face: DEVANAGARI, text: 'र' },
      { face: LATIN, text: ' ' },
      { face: DEVANAGARI, text: 'कार्ड' },
    ]);
  });

  it('keeps a cluster whole, so a vowel sign and a joiner stay with their consonant', () => {
    expect(fallbackRuns('क्‍ष टिकट।', 2, covers)).toEqual([
      { face: DEVANAGARI, text: 'क्‍ष' },
      { face: LATIN, text: ' ' },
      { face: DEVANAGARI, text: 'टिकट।' },
    ]);
  });

  it('leaves what no face has to the last one', () => {
    expect(fallbackRuns('日', 2, covers)).toEqual([{ face: DEVANAGARI, text: '日' }]);
  });
});

describe('breaking lines', () => {
  it('fills each line with whole words', () => {
    expect(wrapWords('one fee shown up front', 11, byLength)).toEqual([
      'one fee',
      'shown up',
      'front',
    ]);
  });

  it('gives a word longer than the line a line of its own', () => {
    expect(wrapWords('a extraordinarily b', 5, byLength)).toEqual(['a', 'extraordinarily', 'b']);
  });

  it('ends the last kept line on a whole word and an ellipsis', () => {
    const lines = wrapWords(
      'sells at the gate, and keeps scanning when the signal goes',
      20,
      byLength,
    );

    expect(clampLines(lines, 2, 20, byLength)).toEqual([
      'sells at the gate,',
      'and keeps scanning…',
    ]);
  });

  it('leaves text that fits as it is', () => {
    expect(clampLines(['one', 'two'], 2, 10, byLength)).toEqual(['one', 'two']);
  });
});

describe("a lead's first sentence", () => {
  it('ends at a full stop in English and at a danda in Nepali', () => {
    expect(firstSentence('Plenty of tickets are bought in person. Sell them here.', 'en')).toBe(
      'Plenty of tickets are bought in person.',
    );
    expect(firstSentence('मासिक शुल्क छैन। निःशुल्क कार्यक्रम निःशुल्क नै हुन्छ।', 'ne')).toBe(
      'मासिक शुल्क छैन।',
    );
  });
});

describe("placing a glyph's outline", () => {
  it('scales font units to pixels and turns y down, as SVG has it', () => {
    expect(placeOutline('M0,0L100,-50Q50,700 -20,10Z', 10, 80, 0.1)).toBe(
      'M10,80L20,85Q15,10 8,79Z',
    );
  });
});
