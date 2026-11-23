import type { ImageSource } from 'expo-image';

import { WEB_URL } from '../lib/config';

/**
 * Widths the storefront's image optimiser serves (Next.js's default device and image sizes): any
 * other is refused, so these are the only ones asked for.
 */
const WIDTHS = [384, 640, 828, 1080, 1920] as const;

/**
 * An event's cover in sizes a phone can choose from (decision 288's resizer): covers are stored
 * once at up to 2400 pixels, and the storefront's `/_next/image` sends WebP at the width asked, so
 * a card on a phone in Nepal costs a tenth of the stored file. expo-image picks the size that
 * fills its frame at the screen's density.
 */
export function coverSources(url: string, web: string = WEB_URL): ImageSource[] {
  return WIDTHS.map((width) => ({
    uri: `${web}/_next/image?url=${encodeURIComponent(url)}&w=${String(width)}&q=75`,
    width,
    cacheKey: `${url}@${String(width)}`,
  }));
}
