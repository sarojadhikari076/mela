import {
  eventImagesControllerComplete,
  eventImagesControllerPrepareUpload,
  eventImagesControllerSetArtwork,
} from '@mela/api-client';
import { IMAGE_CONTENT_TYPES, MAX_IMAGE_BYTES, type ImageContentType } from '@mela/contracts';
import * as ImagePicker from 'expo-image-picker';

import { api } from '../../shared/session';

export type ArtworkKind = 'EVENT_COVER' | 'EVENT_LOGO';

/** Why a picked image didn't go up, for the screen to say in its own words. */
export type UploadFailure = 'wrongType' | 'tooBig' | 'failed';

export type UploadResult =
  { ok: true } | { ok: false; why: UploadFailure } | { ok: false; why: 'cancelled' };

type ArtworkPath = { orgId: string; eventId: string };

const isAccepted = (type: string | null | undefined): type is ImageContentType =>
  (IMAGE_CONTENT_TYPES as readonly string[]).includes(type ?? '');

/** The phone's own photo picker, cropped wide for a cover and square for a logo. */
async function pick(kind: ArtworkKind) {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: kind === 'EVENT_COVER' ? [16, 9] : [1, 1],
    quality: 0.9,
  });

  return result.canceled ? null : (result.assets[0] ?? null);
}

/**
 * An event's cover or logo from the phone (decision 1023), as the web uploads one: the image goes
 * straight to storage on the address the API prepares, then the API checks it and makes it the
 * event's.
 */
export async function uploadArtwork(path: ArtworkPath, kind: ArtworkKind): Promise<UploadResult> {
  const asset = await pick(kind);

  if (asset === null) {
    return { ok: false, why: 'cancelled' };
  }

  if (!isAccepted(asset.mimeType)) {
    return { ok: false, why: 'wrongType' };
  }

  const file = await (await fetch(asset.uri)).blob();

  if (file.size > MAX_IMAGE_BYTES) {
    return { ok: false, why: 'tooBig' };
  }

  try {
    const { data: upload } = await eventImagesControllerPrepareUpload({
      client: api,
      path,
      body: { kind, contentType: asset.mimeType, sizeBytes: file.size },
    });

    if (!upload) {
      return { ok: false, why: 'failed' };
    }

    const sent = await fetch(upload.uploadUrl, {
      method: 'PUT',
      headers: upload.uploadHeaders,
      body: file,
    });
    const { data: image } = sent.ok
      ? await eventImagesControllerComplete({ client: api, path: { ...path, imageId: upload.id } })
      : { data: undefined };
    const { data: set } = image
      ? await eventImagesControllerSetArtwork({
          client: api,
          path,
          body: { kind, imageId: image.id },
        })
      : { data: undefined };

    return set ? { ok: true } : { ok: false, why: 'failed' };
  } catch {
    return { ok: false, why: 'failed' };
  }
}

/** Takes the cover or logo off the event; the image itself stays in storage for its orders. */
export async function removeArtwork(path: ArtworkPath, kind: ArtworkKind): Promise<boolean> {
  try {
    const { data } = await eventImagesControllerSetArtwork({
      client: api,
      path,
      body: { kind, imageId: null },
    });

    return data !== undefined;
  } catch {
    return false;
  }
}
