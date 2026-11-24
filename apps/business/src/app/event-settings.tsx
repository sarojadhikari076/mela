import { eventsControllerUpdate } from '@mela/api-client';
import { MAX_IMAGE_BYTES } from '@mela/contracts';
import { useToast } from '@mela/native/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { EventSettingsScreen } from '../features/event-setup/event-settings-screen';
import {
  removeArtwork,
  uploadArtwork,
  type ArtworkKind,
} from '../features/event-setup/upload-artwork';
import { useSetupCall } from '../features/event-setup/use-setup-call';
import { eventQuery } from '../features/events/events-query';
import { useActiveOrganisation } from '../shared/organisations';
import { api } from '../shared/session';

const BYTES_IN_A_MB = 1024 * 1024;

/** An event › Settings (decision 1023): saved with its version, and its images as they're chosen. */
export default function EventSettingsRoute() {
  const t = useTranslations('eventForm');
  const words = useTranslations('eventSetup');
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const { organisation } = useActiveOrganisation();
  const orgId = organisation?.id ?? '';
  const event = useQuery({ ...eventQuery(orgId, eventId), enabled: organisation !== null });
  const setup = useSetupCall(orgId, eventId);
  const [uploading, setUploading] = useState<ArtworkKind | null>(null);
  const reread = () => queryClient.invalidateQueries({ queryKey: ['events', orgId] });

  if (organisation === null || event.data === undefined) {
    return null;
  }

  const { version } = event.data;
  const path = { orgId, eventId };

  return (
    <>
      <Stack.Screen options={{ title: t('settingsLabel') }} />
      <EventSettingsScreen
        canList={organisation.features.discovery}
        event={event.data}
        onPickArtwork={(kind) => {
          setUploading(kind);
          void uploadArtwork(path, kind).then(async (result) => {
            setUploading(null);

            if (result.ok) {
              await reread();
              toast.show({ variant: 'success', label: words('imageSaved') });
            } else if (result.why !== 'cancelled') {
              toast.show({
                variant: 'danger',
                label:
                  result.why === 'tooBig'
                    ? words('imageTooBig', { max: MAX_IMAGE_BYTES / BYTES_IN_A_MB })
                    : result.why === 'wrongType'
                      ? words('imageWrongType')
                      : words('imageFailed'),
              });
            }
          });
        }}
        onRemoveArtwork={(kind) => {
          void removeArtwork(path, kind).then(async (isRemoved) => {
            if (isRemoved) {
              await reread();
            }

            toast.show(
              isRemoved
                ? { variant: 'success', label: words('imageRemoved') }
                : { variant: 'danger', label: t('images.unreachable') },
            );
          });
        }}
        onSave={(body) =>
          setup.call(
            () =>
              eventsControllerUpdate({
                client: api,
                path,
                headers: { 'If-Match': String(version) },
                body,
              }),
            { done: t('saved') },
          )
        }
        uploading={uploading}
      />
    </>
  );
}
