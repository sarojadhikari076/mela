import { z } from 'zod';

export const IMAGE_KINDS = ['EVENT_COVER', 'EVENT_LOGO', 'TICKET_IMAGE'] as const;
export const EVENT_ARTWORK_KINDS = ['EVENT_COVER', 'EVENT_LOGO'] as const;
/** No SVG, which can carry scripts, and no GIF, because only the first frame would survive. */
export const IMAGE_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_IMAGES_PER_EVENT = 200;

export const imageUploadInputSchema = z.strictObject({
  kind: z.enum(IMAGE_KINDS),
  contentType: z.enum(IMAGE_CONTENT_TYPES),
  /** Signed into the upload address, so storage refuses a file of any other size. */
  sizeBytes: z.number().int().min(1).max(MAX_IMAGE_BYTES),
});

/** The browser sends the file straight to storage, so it never passes through the API. */
export const imageUploadSchema = z.object({
  id: z.uuid(),
  uploadUrl: z.url(),
  uploadHeaders: z.record(z.string(), z.string()),
  expiresAt: z.iso.datetime(),
});

export const imageSchema = z.object({
  id: z.uuid(),
  kind: z.enum(IMAGE_KINDS),
  url: z.url(),
  width: z.number().int(),
  height: z.number().int(),
});

export const eventArtworkInputSchema = z.strictObject({
  kind: z.enum(EVENT_ARTWORK_KINDS),
  /** Null takes the image off the event. */
  imageId: z.uuid().nullable(),
});

export type ImageKind = (typeof IMAGE_KINDS)[number];
export type ImageContentType = (typeof IMAGE_CONTENT_TYPES)[number];
export type ImageUploadInput = z.infer<typeof imageUploadInputSchema>;
export type ImageUpload = z.infer<typeof imageUploadSchema>;
export type ImageView = z.infer<typeof imageSchema>;
export type EventArtworkInput = z.infer<typeof eventArtworkInputSchema>;
