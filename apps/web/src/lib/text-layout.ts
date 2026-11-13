/**
 * The parts of setting text that need no font: which face draws each character, where lines
 * break, and moving an outline into place. `typeset.ts` measures and draws with HarfBuzz.
 */

type Run = { face: number; text: string };

/** Characters that join the cluster around them rather than choosing a font, such as ZWJ. */
const IGNORABLE = /\p{Default_Ignorable_Code_Point}/u;

const ELLIPSIS = '…';

/**
 * Splits text into runs of one face each, as a browser's font fallback does: each character
 * cluster takes the first face that has all of it, and the last face takes what none has.
 */
export function fallbackRuns(
  text: string,
  faces: number,
  covers: (face: number, codePoint: number) => boolean,
): Run[] {
  const runs: Run[] = [];
  const clusters = new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text);

  for (const { segment } of clusters) {
    const codePoints = Array.from(segment)
      .filter((character) => !IGNORABLE.test(character))
      .map((character) => character.codePointAt(0) ?? 0);
    const chosen = Array.from({ length: faces }, (_, face) => face).find((face) =>
      codePoints.every((codePoint) => covers(face, codePoint)),
    );
    const face = chosen ?? faces - 1;
    const last = runs.at(-1);

    if (last?.face === face) {
      last.text += segment;
    } else {
      runs.push({ face, text: segment });
    }
  }

  return runs;
}

/** Breaks between words, as wide as `width` allows. A word wider than the line keeps a line. */
export function wrapWords(text: string, width: number, measure: (line: string) => number) {
  const lines: string[] = [];

  for (const word of text.split(/\s+/u).filter(Boolean)) {
    const line = lines.at(-1);
    const longer = line === undefined ? word : `${line} ${word}`;

    if (line !== undefined && measure(longer) <= width) {
      lines[lines.length - 1] = longer;
    } else {
      lines.push(word);
    }
  }

  return lines;
}

/**
 * Keeps `maxLines` of wrapped text, ending the last on a whole word and an ellipsis when some is
 * left over.
 */
export function clampLines(
  lines: readonly string[],
  maxLines: number,
  width: number,
  measure: (line: string) => number,
) {
  if (lines.length <= maxLines) {
    return [...lines];
  }

  const kept = lines.slice(0, maxLines - 1);
  const words = lines
    .slice(maxLines - 1)
    .join(' ')
    .split(' ');

  while (words.length > 1 && measure(`${words.join(' ')}${ELLIPSIS}`) > width) {
    words.pop();
  }

  return [...kept, `${words.join(' ').replace(/[\s,;:]+$/u, '')}${ELLIPSIS}`];
}

/** The text's first sentence, by the language's own rules, so a danda ends one as a full stop does. */
export function firstSentence(text: string, language: string) {
  const [first] = new Intl.Segmenter(language, { granularity: 'sentence' }).segment(text);

  return (first?.segment ?? text).trim();
}

const COORDINATE_PAIR = /(-?[\d.]+),(-?[\d.]+)/gu;

const round = (value: number) => Math.round(value * 10) / 10;

/**
 * Moves a glyph's outline, in font units with y up, to `x` and `baseline` in pixels with y down.
 * HarfBuzz writes absolute commands with each point as `x,y`.
 */
export function placeOutline(outline: string, x: number, baseline: number, scale: number) {
  return outline.replace(
    COORDINATE_PAIR,
    (_, px: string, py: string) =>
      `${round(x + Number(px) * scale)},${round(baseline - Number(py) * scale)}`,
  );
}
