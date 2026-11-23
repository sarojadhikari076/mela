const HUE_RANGE = 220;

/** One end of an event's stand-in artwork, in OKLCH: lightness 0 to 1, chroma, hue in degrees. */
export type ArtworkStop = { lightness: number; chroma: number; hue: number };

/**
 * An event's colours while it has no artwork (decision 786): two stops of one hue, light to deep,
 * picked from its id, so it keeps the same look everywhere it appears, on the storefront, the
 * dashboard and in Mela (decision 1054), until the organiser adds a cover. The range stops short of
 * purple, which doc 04 rules out.
 */
export function artworkStops(seed: string): readonly [ArtworkStop, ArtworkStop] {
  let hue = 0;

  for (const character of seed) {
    hue = (hue * 31 + character.charCodeAt(0)) % HUE_RANGE;
  }

  return [
    { lightness: 0.5, chroma: 0.1, hue },
    { lightness: 0.3, chroma: 0.08, hue: hue + 50 },
  ];
}
