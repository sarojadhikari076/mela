import { CANOPY_PATHS } from '@mela/contracts';

export type LogoProps = { markOnly?: boolean };

export type CanopyMarkProps = {
  /** The size the mark will be drawn at, in CSS pixels. */
  size?: number;
  className?: string;
};

/**
 * The canopy, `CANOPY_PATHS` from `@mela/contracts`: two bays of a market stall, because a mela is
 * a market and a market is a row of stalls, and because a bay tiles, which is what makes it a
 * system rather than a picture. One master at every size (decision 1054): the valance keeps its
 * ticket bites even in a 16-pixel tab, where they soften rather than vanish, so the mark is the
 * same one everywhere it's seen.
 *
 * Drawn in `currentColor` so it is correct in both themes, in monochrome, and on top of an
 * organiser's own brand colour without anything having to know which.
 *
 * **It is `size` pixels square until a class says otherwise.** A page sizes it with CSS, which
 * beats an SVG's own width and height, as `Logo` does. A share card is drawn by Satori, which reads
 * no classes, and an SVG with no size of its own is drawn at its viewBox's 64: the card's mark came
 * out at 64 in a 47 box, overran the gap and stood below the word's baseline.
 */
export function CanopyMark({ size = 28, className }: CanopyMarkProps) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="currentColor"
      height={size}
      viewBox="0 0 64 64"
      width={size}
    >
      {CANOPY_PATHS.map((path) => (
        <path d={path} key={path} />
      ))}
    </svg>
  );
}

/** The cap height of Space Grotesk, which the wordmark is set in, from the font's OS/2 table. */
const WORDMARK_CAP_HEIGHT = 0.7;

/** The full master's ridge (y 16) to its pole feet (y 59), and its feet to its own bottom edge. */
const RIDGE_TO_FEET = 43 / 64;
const FEET_TO_EDGE = 5 / 64;

/**
 * The lockup's proportions, in ems of the wordmark: the mark's size, how far it drops to stand on
 * the baseline, and the gap before the word. `Logo` spells them as classes and the share cards
 * draw with them, so this is the one copy (a test holds the classes to it).
 */
export const LOCKUP = {
  mark: WORDMARK_CAP_HEIGHT / RIDGE_TO_FEET,
  drop: (WORDMARK_CAP_HEIGHT / RIDGE_TO_FEET) * FEET_TO_EDGE,
  gap: 0.38,
} as const;

/**
 * The brand lockup.
 *
 * The alignment rule, measured rather than eyeballed: the wordmark's cap height is 0.700em and
 * the mark spans ridge to pole feet across 43 of its 64 units, so a mark `0.700/0.672` of the
 * font size puts its ridge exactly on the cap line. Its feet sit 5/64 above its own bottom edge,
 * and a replaced element's baseline is synthesised from its *border* box — a negative margin is
 * ignored — so the translate is what drops the feet onto the baseline.
 */
export function Logo({ markOnly = false }: LogoProps) {
  return (
    <span className="inline-flex items-baseline gap-[0.38em] text-xl font-extrabold tracking-tight">
      <CanopyMark className="h-[1.042em] w-[1.042em] shrink-0 translate-y-[0.081em]" />
      {markOnly ? <span className="sr-only">Mela</span> : 'Mela'}
    </span>
  );
}
