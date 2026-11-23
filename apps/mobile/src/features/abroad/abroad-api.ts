import {
  abroadControllerBless,
  abroadControllerRead,
  attempt,
  familyAbroadControllerCompleteQr,
  familyAbroadControllerDecide,
  familyAbroadControllerPrepareQr,
  familyAbroadControllerRemoveQr,
  familyAbroadControllerSave,
  type Attempt,
} from '@mela/api-client';
import {
  abroadPageSchema,
  abroadSettingsSchema,
  IMAGE_CONTENT_TYPES,
  MAX_IMAGE_BYTES,
  sagunQrUploadSchema,
  type AbroadSettings,
  type AbroadSettingsInput,
  type BlessingInput,
  type ImageContentType,
} from '@mela/contracts';
import { queryOptions } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';

import { FamilyCallFailed, failureOf, familyHeaders } from '../../shared/family/family-api';
import type { FamilyProof } from '../../shared/family/kept-proofs';
import { api } from '../../shared/session';

/** The page from abroad by its key, public to whoever has the link (decision 959). */
export function abroadPageQuery(key: string) {
  return queryOptions({
    queryKey: ['abroad', key],
    queryFn: async () => {
      const result = await attempt(() => abroadControllerRead({ client: api, path: { key } }));

      if (!result.ok) {
        throw new FamilyCallFailed(result.status, result.code);
      }

      return abroadPageSchema.parse(result.data);
    },
    retry: (count, error) => failureOf(error) === 'unreachable' && count < 2,
  });
}

/** A relative's blessing, held for the host to let through (decision 961). */
export const bless = (key: string, body: BlessingInput) =>
  attempt(() => abroadControllerBless({ client: api, path: { key }, body }));

/** The host's page as each change leaves it, or the refusal: every call answers with the whole. */
export type SettingsAnswer =
  { settings: AbroadSettings } | { refused: Attempt<unknown> & { ok: false } };

async function settled(call: () => Promise<Attempt<unknown>>): Promise<SettingsAnswer> {
  const result = await call();

  return result.ok ? { settings: abroadSettingsSchema.parse(result.data) } : { refused: result };
}

type HostArgs = { proof: FamilyProof; bookingId: string };

/** Whether the page is open, its stream and how to send sagun, saved together. */
export const saveAbroad = ({ proof, bookingId }: HostArgs, body: AbroadSettingsInput) =>
  settled(() =>
    attempt(() =>
      familyAbroadControllerSave({
        client: api,
        path: { bookingId },
        headers: familyHeaders(proof.token),
        body,
      }),
    ),
  );

/** A blessing shown on the page and the hall's screen, or hidden from both. */
export const decideBlessing = (
  { proof, bookingId }: HostArgs,
  blessingId: string,
  status: 'SHOWN' | 'HIDDEN',
) =>
  settled(() =>
    attempt(() =>
      familyAbroadControllerDecide({
        client: api,
        path: { bookingId, blessingId },
        headers: familyHeaders(proof.token),
        body: { status },
      }),
    ),
  );

/** The family's QR taken off the page. */
export const removeSagunQr = ({ proof, bookingId }: HostArgs) =>
  settled(() =>
    attempt(() =>
      familyAbroadControllerRemoveQr({
        client: api,
        path: { bookingId },
        headers: familyHeaders(proof.token),
      }),
    ),
  );

const isImage = (type: string | null | undefined): type is ImageContentType =>
  IMAGE_CONTENT_TYPES.some((each) => each === type);

/** Why the family's QR didn't go up, for the page to say. */
export type QrFailure = 'cancelled' | 'unsuitable' | 'failed';

/**
 * The family's own QR from the phone's photos (decision 963), as the web adds one: straight to
 * storage on the address the API prepares, then checked and re-encoded by the API, which puts it
 * on the page. Never the camera: a QR from a bank or wallet is a saved image.
 */
export async function addSagunQr({
  proof,
  bookingId,
}: HostArgs): Promise<{ settings: AbroadSettings } | { why: QrFailure }> {
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  const asset = picked.canceled ? null : (picked.assets[0] ?? null);

  if (asset === null) {
    return { why: 'cancelled' };
  }

  const file = await (await fetch(asset.uri)).blob();

  if (!isImage(asset.mimeType) || file.size > MAX_IMAGE_BYTES) {
    return { why: 'unsuitable' };
  }

  const headers = familyHeaders(proof.token);
  const body = { contentType: asset.mimeType, sizeBytes: file.size };
  const prepared = await attempt(() =>
    familyAbroadControllerPrepareQr({ client: api, path: { bookingId }, headers, body }),
  );
  const upload = prepared.ok ? sagunQrUploadSchema.parse(prepared.data) : null;
  const sent =
    upload &&
    (await fetch(upload.uploadUrl, { method: 'PUT', headers: upload.uploadHeaders, body: file })
      .then(({ ok }) => ok)
      .catch(() => false));
  const done = sent
    ? await settled(() =>
        attempt(() =>
          familyAbroadControllerCompleteQr({
            client: api,
            path: { bookingId, uploadId: upload.uploadId },
            headers,
          }),
        ),
      )
    : null;

  return done !== null && 'settings' in done ? done : { why: 'failed' };
}
