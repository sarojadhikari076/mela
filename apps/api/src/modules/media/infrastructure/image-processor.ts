import sharp from 'sharp';

import type { ImageLimits } from '../domain/image-limits.js';
import { InvalidImageError } from '../domain/media-errors.js';

/** A 50 megapixel limit, far above any phone photo, stops a small file unpacking into a huge one. */
const MAX_INPUT_PIXELS = 50_000_000;
const WEBP_QUALITY = 82;
/** Checked on the file itself, because the type a browser declares can say anything. */
const ACCEPTED_FORMATS = new Set(['jpeg', 'png', 'webp']);

export type ReencodedImage = { data: Buffer; width: number; height: number };

/**
 * Nothing from the original survives but its pixels. Sharp drops metadata unless asked to keep it,
 * which removes the camera details and location a phone photo carries.
 */
export async function reencodeImage(
  input: Buffer,
  { maxWidth, maxHeight }: ImageLimits,
): Promise<ReencodedImage> {
  try {
    const image = sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, autoOrient: true });
    const { format } = await image.metadata();

    if (!ACCEPTED_FORMATS.has(format)) {
      throw new InvalidImageError();
    }

    const { data, info } = await image
      .resize(maxWidth, maxHeight, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: WEBP_QUALITY })
      .toBuffer({ resolveWithObject: true });

    return { data, width: info.width, height: info.height };
  } catch {
    // Whatever sharp stumbled on, it came from the file.
    throw new InvalidImageError();
  }
}
