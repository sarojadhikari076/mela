export type LogoProps = { markOnly?: boolean };

export type CanopyMarkProps = {
  /** The size the mark will be drawn at, in CSS pixels. Picks the master. */
  size?: number;
  className?: string;
};

/**
 * Below this the valance's bites are under one device pixel deep and render as a grey smear
 * rather than a scallop, so the small master drops them. See docs/04-ux-design-system.md.
 */
export const SMALL_MASTER_BELOW = 24;

/**
 * The full master, in a 64-unit box: ridge 16, valley 29, eave 36, valance 36-43, poles 43-59.
 *
 * The roof spans x 6-58 and the valance x 2-62, so **the valance overhangs the roof by four
 * units on each side**. That overhang is the whole reason the shape reads as an awning and not
 * as two mountains: an awning overhangs its frame and a mountain does not.
 *
 * The valance's eight bites are the product's own ticket notch. `stubPath()` in the storefront's
 * `ticket-field.tsx` takes a semicircle out of each stub edge at half the edge's depth; this
 * takes eight out of the valance, also at half its depth (r=3.75 in a 7.5-deep band).
 */
const ROOF = 'M6 36L19 16L32 29L45 16L58 36Z';
const VALANCE = `M2 36H62V43${'a3.75 3.75 0 0 0-7.5 0'.repeat(8)}Z`;

/** The small master: no bites, a deeper valance and thicker poles. Optical sizing, as type has. */
const ROOF_SMALL = 'M5 36L18.5 15L32 29L45.5 15L59 36Z';
const VALANCE_SMALL = 'M1 36H63V44H1Z';

/**
 * The canopy. Two bays of a market stall, because a mela is a market and a market is a row of
 * stalls — and because a bay tiles, which is what makes it a system rather than a picture.
 *
 * Drawn in `currentColor` so it is correct in both themes, in monochrome, and on top of an
 * organiser's own brand colour without anything having to know which.
 */
export function CanopyMark({ size = 28, className }: CanopyMarkProps) {
  const small = size < SMALL_MASTER_BELOW;

  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 64 64" fill="currentColor">
      <path d={small ? ROOF_SMALL : ROOF} />
      <path d={small ? VALANCE_SMALL : VALANCE} />
      {small ? (
        <>
          <rect x="5" y="44" width="8" height="15" />
          <rect x="51" y="44" width="8" height="15" />
        </>
      ) : (
        <>
          <rect x="6" y="43" width="6.5" height="16" rx="1" />
          <rect x="51.5" y="43" width="6.5" height="16" rx="1" />
        </>
      )}
    </svg>
  );
}

/**
 * The brand lockup.
 *
 * The alignment rule, measured rather than eyeballed: Archivo 800's cap height is 0.687em and
 * the mark spans ridge to pole feet across 43 of its 64 units, so a mark sized `0.687/0.672`
 * of the font size puts its ridge exactly on the cap line. Its feet sit 5/64 above its own
 * bottom edge, and a replaced element's baseline is synthesised from its *border* box — a
 * negative margin is ignored — so the translate is what drops the feet onto the baseline.
 */
export function Logo({ markOnly = false }: LogoProps) {
  return (
    <span className="inline-flex items-baseline gap-[0.38em] text-xl font-extrabold tracking-tight">
      <CanopyMark className="h-[1.022em] w-[1.022em] shrink-0 translate-y-[0.08em]" />
      {markOnly ? <span className="sr-only">Mela</span> : 'Mela'}
    </span>
  );
}
