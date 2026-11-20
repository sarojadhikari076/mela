import type { ImageKind } from '@mela/contracts';

export type ImageLimits = { maxWidth: number; maxHeight: number };

/** Sharp enough for a large screen at each image's biggest use, and no bigger. */
export const IMAGE_LIMITS: Record<ImageKind, ImageLimits> = {
  EVENT_COVER: { maxWidth: 2400, maxHeight: 2400 },
  EVENT_LOGO: { maxWidth: 512, maxHeight: 512 },
  TICKET_IMAGE: { maxWidth: 1200, maxHeight: 1200 },
};

/**
 * A family's own payment QR on their page from abroad (decision 963): big enough to scan from a
 * phone held up to another screen, and re-encoded like any image so nothing but its pixels stays.
 */
export const QR_IMAGE_LIMITS: ImageLimits = { maxWidth: 1200, maxHeight: 1200 };
