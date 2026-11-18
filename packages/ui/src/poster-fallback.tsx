import { artworkGradient } from './artwork.js';

export type PosterFallbackProps = {
  /** Picks the gradient, so an event keeps the same colours everywhere it appears. */
  id: string;
  name: string;
  className?: string;
};

/**
 * An event with no artwork, as a typographic poster (decision 786): its name in the display face,
 * white on its gradient under a dark scrim, set by Nepali's own rules on a Nepali page. Type as the poster, with no shapes, so a page of
 * events without covers reads as a line-up rather than as stock illustration.
 */
export function PosterFallback({ id, name, className = '' }: PosterFallbackProps) {
  return (
    <div
      aria-hidden
      className={`absolute inset-0 flex items-end bg-cover ${className}`}
      style={{ backgroundImage: artworkGradient(id) }}
    >
      <span className="absolute inset-0 bg-linear-to-t from-black/60 via-black/10 to-transparent" />
      <span className="relative line-clamp-3 p-4 font-display text-2xl leading-[0.95] font-black wrap-break-word text-white uppercase [font-stretch:125%] [&:lang(ne)]:leading-[1.2] [&:lang(ne)]:normal-case">
        {name}
      </span>
    </div>
  );
}
