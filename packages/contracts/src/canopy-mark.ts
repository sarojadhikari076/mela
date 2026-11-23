/**
 * Mela's mark, the canopy, in its 64-unit box: one master at every size (decision 1054), drawn by
 * the storefront's and dashboard's `CanopyMark`, the apps' `MelaMark`, and every icon, favicon and
 * splash `scripts/brand-icons.mjs` writes. Ridge 16, valley 29, eave 36, valance 36 to 43, poles 43
 * to 59 (doc 04's lockup).
 *
 * The valance (x 2 to 62) overhangs the roof (x 6 to 58) by four units each side, which is what
 * makes it read as an awning and not as two mountains. Its eight bites are the ticket's notch: a
 * semicircle half the band's depth, as `STUB_SDF` takes from a stub's edge.
 */
export const CANOPY_PATHS = [
  // The roof: two bays of a market stall.
  'M6 36L19 16L32 29L45 16L58 36Z',
  // The valance, with its eight bites.
  `M2 36H62V43${'a3.75 3.75 0 0 0-7.5 0'.repeat(8)}Z`,
  // The poles, 6.5 by 16 at x 6 and 51.5, with corners of 1.
  'M7 43h4.5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V44a1 1 0 0 1 1-1Z',
  'M52.5 43H57a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4.5a1 1 0 0 1-1-1V44a1 1 0 0 1 1-1Z',
] as const;

/** Where the drawing sits in its box: x 2 to 62 and y 16 to 59, for placing it by its middle. */
export const CANOPY_BOUNDS = { left: 2, top: 16, right: 62, bottom: 59 } as const;

/** The brand's two colours, `--brand-marigold` and `--brand-marigold-ink` (doc 04). */
export const BRAND_COLOURS = { marigold: '#f8a300', ink: '#171008' } as const;
