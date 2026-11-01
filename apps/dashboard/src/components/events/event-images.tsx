'use client';

import { Card, Heading } from '@heroui/react';
import { eventImagesControllerSetArtwork } from '@ticketpulse/api-client';
import type { EventView } from '@ticketpulse/contracts';
import { useRouter } from 'next/navigation';

import { browserApi } from '../../lib/browser-api';
import { ImageUploadError, uploadImage } from '../../lib/upload-image';
import { ImagePicker } from '../image-picker';

type ArtworkKind = 'EVENT_COVER' | 'EVENT_LOGO';

const UNREACHABLE = "We couldn't save that. Check your connection and try again.";

export function EventImages({
  organizationId,
  event,
}: {
  organizationId: string;
  event: EventView;
}) {
  const router = useRouter();
  const path = { orgId: organizationId, eventId: event.id };

  async function setArtwork(kind: ArtworkKind, imageId: string | null) {
    const { data, error } = await eventImagesControllerSetArtwork({
      client: browserApi,
      path,
      body: { kind, imageId },
    });

    if (!data) {
      throw new ImageUploadError((error as { title?: string } | undefined)?.title ?? UNREACHABLE);
    }

    router.refresh();
  }

  async function upload(kind: ArtworkKind, file: File) {
    const { id } = await uploadImage(path, kind, file);

    await setArtwork(kind, id);
  }

  return (
    <Card className="gap-4 p-4">
      <Heading level={2} className="text-base font-semibold">
        Images
      </Heading>
      <ImagePicker
        label="Cover image"
        description="The main image on your event page. Wide images work best."
        imageUrl={event.coverImageUrl}
        onFile={(file) => upload('EVENT_COVER', file)}
        onRemove={() => setArtwork('EVENT_COVER', null)}
      />
      <ImagePicker
        label="Logo"
        description="Your event's logo or badge. A square with a clear background works best."
        imageUrl={event.logoImageUrl}
        previewClassName="h-20"
        onFile={(file) => upload('EVENT_LOGO', file)}
        onRemove={() => setArtwork('EVENT_LOGO', null)}
      />
    </Card>
  );
}
