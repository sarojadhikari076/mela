'use client';

import { Button, Paragraph } from '@heroui/react';
import {
  attempt,
  familyAbroadControllerCompleteQr,
  familyAbroadControllerPrepareQr,
  familyAbroadControllerRemoveQr,
} from '@mela/api-client';
import {
  IMAGE_CONTENT_TYPES,
  MAX_IMAGE_BYTES,
  abroadSettingsSchema,
  sagunQrUploadSchema,
  type AbroadSettings,
  type ImageContentType,
} from '@mela/contracts';
import { Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';

import { browserApi } from '../../../lib/browser-api';
import { familyHeaders } from '../../family/family-session';

const isAccepted = (type: string): type is ImageContentType =>
  (IMAGE_CONTENT_TYPES as readonly string[]).includes(type);

type QrArgs = { bookingId: string; token: string };

/**
 * The family's own QR image, the way an event's images go (decision 963): straight to storage,
 * then checked and re-encoded by the API, which publishes it. Null when anything failed.
 */
async function uploadQr({ bookingId, token }: QrArgs, file: File): Promise<AbroadSettings | null> {
  if (!isAccepted(file.type) || file.size > MAX_IMAGE_BYTES) {
    return null;
  }

  const headers = familyHeaders(token);
  const body = { contentType: file.type, sizeBytes: file.size };
  const prepared = await attempt(() =>
    familyAbroadControllerPrepareQr({ client: browserApi, path: { bookingId }, headers, body }),
  );

  if (!prepared.ok) {
    return null;
  }

  const upload = sagunQrUploadSchema.parse(prepared.data);
  const sent = await fetch(upload.uploadUrl, {
    method: 'PUT',
    headers: upload.uploadHeaders,
    body: file,
  }).catch(() => null);

  if (!sent?.ok) {
    return null;
  }

  const done = await attempt(() =>
    familyAbroadControllerCompleteQr({
      client: browserApi,
      path: { bookingId, uploadId: upload.uploadId },
      headers,
    }),
  );

  return done.ok ? abroadSettingsSchema.parse(done.data) : null;
}

export type SagunQrProps = QrArgs & {
  settings: AbroadSettings;
  onSaved: (settings: AbroadSettings) => void;
};

/** The QR relatives scan to send sagun to the family's own account. Mela never holds the money. */
export function SagunQr({ bookingId, token, settings, onSaved }: SagunQrProps) {
  const t = useTranslations('abroad.host.qr');
  const input = useRef<HTMLInputElement>(null);
  const [isPending, setPending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function chosen(file: File | undefined) {
    if (!file) {
      return;
    }

    setPending(true);

    const saved = await uploadQr({ bookingId, token }, file);

    setPending(false);
    setProblem(saved ? null : t('failed'));

    if (saved) {
      onSaved(saved);
    }
  }

  async function remove() {
    const result = await attempt(() =>
      familyAbroadControllerRemoveQr({
        client: browserApi,
        path: { bookingId },
        headers: familyHeaders(token),
      }),
    );

    if (result.ok) {
      onSaved(abroadSettingsSchema.parse(result.data));
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <Paragraph className="text-muted" size="sm">
        {t('hint')}
      </Paragraph>
      {settings.sagunQrUrl && (
        // The family's own image, published by the API at its own size.
        // eslint-disable-next-line @next/next/no-img-element
        <img alt={t('alt')} className="w-40 rounded-xl bg-white p-2" src={settings.sagunQrUrl} />
      )}
      <input
        ref={input}
        accept={IMAGE_CONTENT_TYPES.join(',')}
        aria-label={t('upload')}
        className="sr-only"
        type="file"
        onChange={(event) => void chosen(event.target.files?.[0])}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          isPending={isPending}
          size="sm"
          variant="secondary"
          onPress={() => {
            input.current?.click();
          }}
        >
          {settings.sagunQrUrl ? t('replace') : t('upload')}
        </Button>
        {settings.sagunQrUrl && (
          <Button size="sm" variant="tertiary" onPress={() => void remove()}>
            {t('remove')}
          </Button>
        )}
      </div>
      {problem && <Problem message={problem} />}
    </div>
  );
}
