import { zodResolver } from '@hookform/resolvers/zod';
import type { EventInput, EventView } from '@mela/contracts';
import { IconTile } from '@mela/native/ui/icon-tile';
import { Notice as Callout } from '@mela/native/ui/notice';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { SettingsPage } from '@mela/native/ui/settings-page';
import { Image } from 'expo-image';
import { Button } from 'heroui-native';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { useDiscardGuard } from '../../shared/discard-guard';
import { Notice } from '../../shared/form-parts';

import { BasicsFields, DetailsFields, SellingFields, WhereFields } from './event-fields';
import {
  eventFormSchema,
  eventInputOf,
  eventValuesOf,
  type EventOutput,
  type EventValues,
} from './event-values';
import type { ArtworkKind } from './upload-artwork';

export type EventSettingsScreenProps = {
  event: EventView;
  canList: boolean;
  /** Null once saved. */
  onSave: (input: EventInput) => Promise<string | null>;
  /** Picks an image from the phone's photos and makes it the cover or logo. */
  onPickArtwork: (kind: ArtworkKind) => void;
  onRemoveArtwork: (kind: ArtworkKind) => void;
  /** Which image is going up now, so its row says so. */
  uploading: ArtworkKind | null;
};

type ArtworkRowProps = Pick<EventSettingsScreenProps, 'onPickArtwork' | 'onRemoveArtwork'> & {
  kind: ArtworkKind;
  url: string | null;
  isUploading: boolean;
};

/** A cover or logo: the image as it is, what it's for, and a way to choose another or remove it. */
function ArtworkRow({ kind, url, isUploading, onPickArtwork, onRemoveArtwork }: ArtworkRowProps) {
  const t = useTranslations('eventForm.images');
  const words = useTranslations('eventSetup');
  const isCover = kind === 'EVENT_COVER';

  return (
    <View className="gap-3 px-4 py-3">
      <ListRow
        leading={
          url === null ? (
            <IconTile name="photo" />
          ) : (
            <Image
              accessibilityIgnoresInvertColors
              contentFit="cover"
              source={{ uri: url }}
              style={{ width: isCover ? 64 : 40, height: 40, borderRadius: 8 }}
            />
          )
        }
        subtitle={isCover ? t('coverHint') : t('logoHint')}
        subtitleLines={2}
        title={isCover ? t('cover') : t('logo')}
      />
      <View className="flex-row gap-3">
        <Button
          className="flex-1"
          isDisabled={isUploading}
          onPress={() => {
            onPickArtwork(kind);
          }}
          size="sm"
          variant="secondary"
        >
          {url === null ? words('addImage') : words('replaceImage')}
        </Button>
        {url !== null && (
          <Button
            isDisabled={isUploading}
            onPress={() => {
              onRemoveArtwork(kind);
            }}
            size="sm"
            variant="ghost"
          >
            {words('removeImage')}
          </Button>
        )}
      </View>
    </View>
  );
}

/**
 * An event's settings (decision 1023), the web's on a phone: its cover and logo first, which save
 * as they're chosen, then under one save what buyers read, when and where, and how it sells. A cancelled
 * or archived event can't change, which it says.
 */
export function EventSettingsScreen(props: EventSettingsScreenProps) {
  const t = useTranslations('eventForm');
  const words = useTranslations('eventSetup');
  const errors = useTranslations('eventForm.errors');
  const { event } = props;
  const resolver = useMemo(() => zodResolver(eventFormSchema(errors)), [errors]);
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState, reset } = useForm<EventValues, unknown, EventOutput>({
    resolver,
    defaultValues: eventValuesOf(event),
  });
  useDiscardGuard(formState);
  const submit = handleSubmit(async (values) => {
    setProblem(null);

    const answer = await props.onSave(eventInputOf(values));

    if (answer === null) {
      reset(values);
    } else {
      setProblem(answer);
    }
  });

  if (event.status === 'CANCELLED' || event.status === 'ARCHIVED') {
    return (
      <SettingsPage>
        <Callout icon="lock" title={words('locked')} tone="warning" />
      </SettingsPage>
    );
  }

  return (
    <SettingsPage>
      {/* First, as the event's page leads with its cover: each image saves as it's chosen. */}
      <Section title={t('tabs.images')}>
        <ListCard look="inset">
          {(['EVENT_COVER', 'EVENT_LOGO'] as const).map((kind) => (
            <ArtworkRow
              isUploading={props.uploading === kind}
              key={kind}
              kind={kind}
              onPickArtwork={props.onPickArtwork}
              onRemoveArtwork={props.onRemoveArtwork}
              url={kind === 'EVENT_COVER' ? event.coverImageUrl : event.logoImageUrl}
            />
          ))}
        </ListCard>
      </Section>
      {problem !== null && <Notice status="danger" title={problem} />}
      <Section title={t('tabs.details')}>
        <View className="gap-5">
          <BasicsFields control={control} />
          <DetailsFields control={control} />
        </View>
      </Section>
      <Section title={t('tabs.schedule')}>
        <View className="gap-5">
          <WhereFields control={control} />
        </View>
      </Section>
      <Section title={t('tabs.rules')}>
        <View className="gap-5">
          <SellingFields canList={props.canList} control={control} />
        </View>
      </Section>
      <Button
        isDisabled={formState.isSubmitting || !formState.isDirty}
        onPress={() => {
          void submit();
        }}
      >
        {t('saveChanges')}
      </Button>
    </SettingsPage>
  );
}
