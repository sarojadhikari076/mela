'use client';

import { Card } from '@heroui/react';
import { eventImagesControllerSetArtwork, problemMessage } from '@ticketpulse/api-client';
import type { EventView } from '@ticketpulse/contracts';
import { useRouter } from 'next/navigation';

import { browserApi } from '../../lib/browser/browser-api';
import { ImageUploadError, uploadImage } from '../../lib/browser/upload-image';
import { ImagePicker } from '../../shared/forms/image-picker';

type ArtworkKind = 'EVENT_COVER' | 'EVENT_LOGO';

const UNREACHABLE = "We couldn't save that. Check your connection and try again.";

export type EventImagesProps = {
  organizationId: string;
  event: EventView;
};

export function EventImages({ organizationId, event }: EventImagesProps) {
  const router = useRouter();
  const path = { orgId: organizationId, eventId: event.id };

  async function setArtwork(kind: ArtworkKind, imageId: string | null) {
    const { data, error } = await eventImagesControllerSetArtwork({
      client: browserApi,
      path,
      body: { kind, imageId },
    });

    if (!data) {
      throw new ImageUploadError(problemMessage(error, UNREACHABLE));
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
          label="Cover image"
          description="The main image on your event page. Wide images work best."
          imageUrl={event.coverImageUrl}
          onFile={(file) => upload('EVENT_COVER', file)}
          onRemove={() => setArtwork('EVENT_COVER', null)}
        />
      </Card>
      <Card className="p-5">
        <ImagePicker
          label="Logo"
          description="Your event's logo or badge. A square with a clear background works best."
          imageUrl={event.logoImageUrl}
          previewClassName="h-20"
          onFile={(file) => upload('EVENT_LOGO', file)}
          onRemove={() => setArtwork('EVENT_LOGO', null)}
        />
      </Card>
    </div>
  );
}
