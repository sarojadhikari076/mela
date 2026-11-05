import type { EventImageProps } from '@ticketpulse/ui';
import Image from 'next/image';

/**
 * An event's image, resized for each screen. Covers are stored once at up to 2400 pixels wide, so
 * a phone fetches a fraction of that (doc 14, decision 288).
 */
export function EventImage({ src, sizes, isPriority = false }: EventImageProps) {
  return (
    <Image fill alt="" className="object-cover" preload={isPriority} sizes={sizes} src={src} />
  );
}
