import { artworkStops, type ArtworkStop } from '@mela/contracts';

const oklch = ({ lightness, chroma, hue }: ArtworkStop) =>
  `oklch(${String(lightness)} ${String(chroma)} ${String(hue)})`;

/**
 * An event's stand-in artwork as a CSS gradient, from `artworkStops` in `@mela/contracts`, which
 * Mela draws from too (decision 1054): stable for an event until the organiser adds real artwork.
 */
export function artworkGradient(id: string): string {
  const [from, to] = artworkStops(id);

  return `linear-gradient(135deg, ${oklch(from)}, ${oklch(to)})`;
}
