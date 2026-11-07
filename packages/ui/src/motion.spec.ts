import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { DURATION, easeOut, rollStep } from './motion.js';

/**
 * The motion system is CSS, so most of what can go wrong with it is invisible to types and tests.
 * These are the three ways it has to stay honest, checked against the stylesheet itself:
 *
 * 1. Every utility is safe for someone who asked for less movement. Forgetting the guard on one
 *    utility is a silent accessibility failure on whichever screen uses it.
 * 2. Every duration comes from the scale. A `300ms` written by hand is how a vocabulary of four
 *    durations becomes a vocabulary of forty.
 * 3. No keyframes are left behind. Motion nothing uses is motion nobody reviewed.
 */
const MOTION = readFileSync(fileURLToPath(new URL('../motion.css', import.meta.url)), 'utf8');

/** The body of a block, from the brace after its header to the one that closes it. */
function bodyOf(source: string, from: number): string {
  const open = source.indexOf('{', from);
  let depth = 0;

  for (let at = open; at < source.length; at += 1) {
    if (source[at] === '{') {
      depth += 1;
    } else if (source[at] === '}') {
      depth -= 1;

      if (depth === 0) {
        return source.slice(open + 1, at);
      }
    }
  }

  throw new Error(`Unclosed block at ${String(from)} in motion.css`);
}

function blocks(keyword: string): { name: string; body: string }[] {
  return [...MOTION.matchAll(new RegExp(`@${keyword}\\s+([\\w-]+)`, 'g'))].map((match) => ({
    name: match[1] ?? '',
    body: bodyOf(MOTION, match.index),
  }));
}

const UTILITIES = blocks('utility');
const KEYFRAMES = blocks('keyframes');

describe('the motion stylesheet', () => {
  it('declares utilities and keyframes to check', () => {
    expect(UTILITIES.length).toBeGreaterThan(5);
    expect(KEYFRAMES.length).toBeGreaterThan(3);
  });

  it.each(UTILITIES.map(({ name }) => name))('%s answers prefers-reduced-motion', (name) => {
    const { body = '' } = UTILITIES.find((utility) => utility.name === name) ?? {};

    // A utility that lives entirely inside a scroll-timeline @supports needs no guard of its own:
    // a browser without scroll timelines never applies the keyframes' starting state, so reduced
    // motion and no support arrive at the same place, which is the content simply being there.
    const isScrollDriven = body.includes('@supports (animation-timeline: view())');

    expect(isScrollDriven || body.includes('prefers-reduced-motion')).toBe(true);
  });

  it.each(UTILITIES.map(({ name }) => name))('%s takes its timing from the scale', (name) => {
    const { body = '' } = UTILITIES.find((utility) => utility.name === name) ?? {};
    // Comments are not declarations. `press` documents the 250ms HeroUI ships on `.button`, which
    // is the reason that utility exists, and a rule that forbade saying so would be a rule against
    // writing down what the code is working around.
    const declarations = body.replace(/\/\*[\s\S]*?\*\//g, '');
    // Zero is not a duration, and it is the only sane fallback for a variable set from JavaScript.
    const literals = [...declarations.matchAll(/(?<![\w-])(\d+(?:\.\d+)?)(ms|s)(?![\w-])/g)].filter(
      ([, amount]) => Number(amount) !== 0,
    );

    expect(literals.map(([whole]) => whole)).toEqual([]);
  });

  it('uses every keyframes it defines', () => {
    const used = UTILITIES.map(({ body }) => body).join('\n');
    const unused = KEYFRAMES.filter(({ name }) => !used.includes(name)).map(({ name }) => name);

    expect(unused).toEqual([]);
  });

  it('defines the whole duration scale, and no more', () => {
    const scale = [...MOTION.matchAll(/--duration-([\w-]+):/g)].map(([, name]) => name);

    expect(scale).toEqual(['instant', 'fast', 'base', 'slow', 'deliberate']);
  });

  it('hands JavaScript the same numbers it declares in CSS', () => {
    // Two places need a number rather than a token: a figure rolled frame by frame, and Recharts,
    // which takes milliseconds. Without this, the scale has two homes and only one of them is
    // checked, which is how `--duration-base` becomes 180ms in CSS and 200 in a chart.
    const declared = Object.fromEntries(
      [...MOTION.matchAll(/--duration-([\w-]+):\s*(\d+)ms/g)].map(([, name = '', ms]) => [
        name,
        Number(ms),
      ]),
    );

    expect(declared).toEqual(DURATION);
  });

  it('spends the one long duration on the ticket alone', () => {
    const spenders = UTILITIES.filter(({ body }) => body.includes('--duration-deliberate')).map(
      ({ name }) => name,
    );

    // The purchase is the moment the buyer came for. A bar filling to a capacity and a live
    // figure changing by itself are the only others allowed to take their time: one is drawing a
    // quantity, and the other has to be noticed from across a room.
    expect(spenders).toEqual(['grow-right', 'flash-accent', 'print-ticket']);
  });
});

describe('every app', () => {
  const ROOT = new URL('../../../', import.meta.url);
  const SOURCES = ['apps/web/src', 'apps/dashboard/src', 'apps/door/src', 'packages/ui/src'];

  /** Every component in the three apps and the shared package, as text. */
  function sourceFiles(): { path: string; text: string }[] {
    return SOURCES.flatMap((source) => {
      const directory = fileURLToPath(new URL(source, ROOT));

      return readdirSync(directory, { recursive: true, withFileTypes: true })
        .filter(
          (entry) => entry.isFile() && /\.tsx?$/.test(entry.name) && !entry.name.includes('.spec.'),
        )
        .map((entry) => {
          const path = join(entry.parentPath, entry.name);

          return { path: path.slice(path.indexOf(source)), text: readFileSync(path, 'utf8') };
        });
    });
  }

  it('takes its durations from the scale and never writes its own', () => {
    // A `duration-200` written by hand is how four durations become forty, and it is the kind of
    // thing nothing else in the toolchain notices. `duration-(--duration-base)` is the spelling.
    const offenders = sourceFiles()
      .filter(({ text }) => /\bduration-(\[|\d)/.test(text))
      .map(({ path }) => path);

    expect(offenders).toEqual([]);
  });

  /**
   * Things that move. A colour or an opacity changing is not motion, and `prefers-reduced-motion`
   * is about movement: killing a fade would make focus and hover states snap for the people it is
   * meant to help, which is why those are deliberately not listed here.
   */
  const MOVES =
    /\banimate-\[|\btransition-(transform|all)\b|\btransition-\[[^\]]*(transform|translate|scale|rotate|width|height|top|left|right|bottom|inset|margin)/;

  it('never moves anything without saying what happens when motion is reduced', () => {
    // A utility from `motion.css` carries its own guard. A hand-written one has to say so itself.
    const offenders = sourceFiles()
      .filter(({ text }) =>
        text
          .split('\n')
          .some((line) => MOVES.test(line) && !/motion-reduce:|transition-none/.test(line)),
      )
      .map(({ path }) => path);

    expect(offenders).toEqual([]);
  });
});

describe('rolling a figure', () => {
  it('starts where it was and lands exactly where it is going', () => {
    expect(rollStep(1_000, 4_130, 0)).toBe(1_000);
    expect(rollStep(1_000, 4_130, 1)).toBe(4_130);
  });

  it('never leaves a rounded frame as the final figure', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -1e6, max: 1e6 }),
        fc.integer({ min: -1e6, max: 1e6 }),
        (from, to) => {
          expect(rollStep(from, to, 1)).toBe(to);
          expect(rollStep(from, to, 1.5)).toBe(to);
        },
      ),
    );
  });

  it('only ever shows whole units, because a half penny is not a price', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100_000 }),
        fc.integer({ min: 0, max: 100_000 }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        (from, to, progress) => {
          expect(Number.isInteger(rollStep(from, to, progress))).toBe(true);
        },
      ),
    );
  });

  it('stays between the two figures, so no frame shows a price neither side asked for', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100_000 }),
        fc.integer({ min: 0, max: 100_000 }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        (from, to, progress) => {
          const shown = rollStep(from, to, progress);

          expect(shown).toBeGreaterThanOrEqual(Math.min(from, to));
          expect(shown).toBeLessThanOrEqual(Math.max(from, to));
        },
      ),
    );
  });

  it('eases out: half the time is more than half the distance', () => {
    expect(easeOut(0.5)).toBeGreaterThan(0.5);
    expect(easeOut(0)).toBe(0);
    expect(easeOut(1)).toBe(1);
  });
});
