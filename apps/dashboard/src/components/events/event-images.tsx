'use client';

import { Card } from '@heroui/react';
import { eventImagesControllerSetArtwork, problemOf } from '@mela/api-client';
import type { EventView } from '@mela/contracts';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { browserApi } from '../../lib/browser/browser-api';
import { ImageUploadError, uploadImage } from '../../lib/browser/upload-image';
import { useProblem } from '../../lib/browser/use-problem';
import { ImagePicker } from '../../shared/forms/image-picker';

type ArtworkKind = 'EVENT_COVER' | 'EVENT_LOGO';

export type EventImagesProps = {
  organizationId: string;
  event: EventView;
};

export function EventImages({ organizationId, event }: EventImagesProps) {
  const router = useRouter();
  const t = useTranslations('eventForm.images');
  const sayProblem = useProblem();
  const path = { orgId: organizationId, eventId: event.id };

  async function setArtwork(kind: ArtworkKind, imageId: string | null) {
    const { data, error } = await eventImagesControllerSetArtwork({
      client: browserApi,
      path,
      body: { kind, imageId },
    });

    if (!data) {
      throw new ImageUploadError(sayProblem(problemOf(error, t('unreachable'))));
    }

    router.refresh();
  }

  async function upload(kind: ArtworkKind, file: File) {
    const { id } = await uploadImage(path, kind, file);

    await setArtwork(kind, id);
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="p-5">
        <ImagePicker
          label={t('cover')}
          description={t('coverHint')}
          imageUrl={event.coverImageUrl}
          onFile={(file) => upload('EVENT_COVER', file)}
          onRemove={() => setArtwork('EVENT_COVER', null)}
        />
      </Card>
      <Card className="p-5">
        <ImagePicker
          label={t('logo')}
          description={t('logoHint')}
          imageUrl={event.logoImageUrl}
          previewClassName="h-20"
          onFile={(file) => upload('EVENT_LOGO', file)}
          onRemove={() => setArtwork('EVENT_LOGO', null)}
        />
      </Card>
    </div>
  );
}
