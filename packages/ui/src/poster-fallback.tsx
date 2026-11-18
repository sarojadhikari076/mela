import { artworkGradient } from './artwork.js';

export type PosterFallbackProps = {
  /** Picks the gradient, so an event keeps the same colours everywhere it appears. */
  id: string;
  name: string;
  className?: string;
  /** For a page whose heading already says the name nearby, as an event page's does on a phone. */
  nameClassName?: string;
};

/**
 * An event with no artwork, as a typographic poster (decision 786): its name in the display face,
 * white on its gradient under a dark scrim, set by Nepali's own rules on a Nepali page. Type as
 * the poster, with no shapes, so a page of events without covers reads as a line-up rather than as
 * stock illustration. The type follows the poster's own width, so a narrow card still fits a word.
 */
export function PosterFallback({
  id,
  name,
  className = '',
  nameClassName = '',
}: PosterFallbackProps) {
  return (
    <div
      aria-hidden
      className={`@container absolute inset-0 flex items-end bg-cover p-4 ${className}`}
      style={{ backgroundImage: artworkGradient(id) }}
    >
      <span className="absolute inset-0 bg-linear-to-t from-black/60 via-black/10 to-transparent" />
      <span
        className={`relative line-clamp-3 font-display text-[min(1.5rem,10cqi)] leading-[0.95] font-black wrap-break-word text-white uppercase [font-stretch:125%] [&:lang(ne)]:leading-[1.2] [&:lang(ne)]:normal-case ${nameClassName}`}
      >
        {name}
      </span>
    </div>
  );
}
