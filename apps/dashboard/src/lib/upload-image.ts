import {
  eventImagesControllerComplete,
  eventImagesControllerPrepareUpload,
} from '@ticketpulse/api-client';
import {
  IMAGE_CONTENT_TYPES,
  MAX_IMAGE_BYTES,
  type ImageContentType,
  type ImageKind,
  type ImageView,
} from '@ticketpulse/contracts';

import { browserApi } from './browser-api';

const UNREACHABLE = "We couldn't upload that image. Check your connection and try again.";
const WRONG_TYPE = 'Use a JPEG, PNG or WebP image.';
const TOO_BIG = `Use an image of ${String(MAX_IMAGE_BYTES / (1024 * 1024))} MB or less.`;

/** Its message is written for the organiser. */
export class ImageUploadError extends Error {}

function isAccepted(type: string): type is ImageContentType {
  return (IMAGE_CONTENT_TYPES as readonly string[]).includes(type);
}

function failure(error: unknown): ImageUploadError {
  const title = (error as { title?: string } | undefined)?.title;

  return new ImageUploadError(title ?? UNREACHABLE);
}

/** The file goes straight to storage, then the API checks it and makes it public. */
export async function uploadImage(
  path: { orgId: string; eventId: string },
  kind: ImageKind,
  file: File,
): Promise<ImageView> {
  if (!isAccepted(file.type)) {
    throw new ImageUploadError(WRONG_TYPE);
  }

  if (file.size > MAX_IMAGE_BYTES) {
    throw new ImageUploadError(TOO_BIG);
  }

  const { data: upload, error } = await eventImagesControllerPrepareUpload({
    client: browserApi,
    path,
    body: { kind, contentType: file.type, sizeBytes: file.size },
  });

  if (!upload) {
    throw failure(error);
  }

  const { ok } = await fetch(upload.uploadUrl, {
    method: 'PUT',
    headers: upload.uploadHeaders,
    body: file,
  });

  if (!ok) {
    throw new ImageUploadError(UNREACHABLE);
  }

  const { data: image, error: problem } = await eventImagesControllerComplete({
    client: browserApi,
    path: { ...path, imageId: upload.id },
  });

  if (!image) {
    throw failure(problem);
  }

  return image;
}
