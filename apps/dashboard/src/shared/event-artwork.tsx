import { artworkGradient } from '@ticketpulse/ui';
import Image from 'next/image';

export type EventArtworkProps = {
  id: string;
  name: string;
  imageUrl: string | null;
  className?: string;
};

export function EventArtwork({ id, name, imageUrl, className }: EventArtworkProps) {
  // Already re-encoded and sized by the API, so Next has nothing to add.
  if (imageUrl) {
    return (
      <div aria-hidden className={`relative overflow-hidden ${className ?? ''}`}>
        <Image fill unoptimized alt="" className="object-cover" src={imageUrl} />
      </div>
    );
  }

  return (
    <div
      aria-hidden
      className={`flex items-end overflow-hidden p-3 ${className ?? ''}`}
      style={{ backgroundImage: artworkGradient(id) }}
    >
      <span className="text-5xl leading-none font-bold text-white/25">{name.charAt(0)}</span>
    </div>
  );
}
