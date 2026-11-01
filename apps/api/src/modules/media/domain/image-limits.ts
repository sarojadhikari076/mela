import type { ImageKind } from '@ticketpulse/contracts';

export type ImageLimits = { maxWidth: number; maxHeight: number };

/** Sharp enough for a large screen at each image's biggest use, and no bigger. */
export const IMAGE_LIMITS: Record<ImageKind, ImageLimits> = {
  EVENT_COVER: { maxWidth: 2400, maxHeight: 2400 },
  EVENT_LOGO: { maxWidth: 512, maxHeight: 512 },
  TICKET_IMAGE: { maxWidth: 1200, maxHeight: 1200 },
};
