import {
  SAGUN_NOTE_MAX_LENGTH,
  streamUrlOf,
  type AbroadSettings,
  type AbroadSettingsInput,
} from '@mela/contracts';
import { FormField, Notice } from '@mela/native/ui/form-field';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Button, Switch } from 'heroui-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

type AbroadSettingsFormProps = {
  settings: AbroadSettings;
  /** Saves it; a problem to show, or null once it's saved. */
  onSave: (input: AbroadSettingsInput) => Promise<string | null>;
};

/**
 * The page's own settings (decision 958): whether anyone with its link may open it, the family's
 * stream on YouTube or Facebook (960), and how to send sagun in the family's own words (963),
 * saved together.
 */
export function AbroadSettingsForm({ settings, onSave }: AbroadSettingsFormProps) {
  const t = useTranslations('abroad.host');
  const [isOpen, setOpen] = useState(settings.isOpen);
  const [problem, setProblem] = useState<string | null>(null);
  const [isSaved, setSaved] = useState(false);
  const { control, handleSubmit, setError, formState } = useForm({
    defaultValues: { stream: settings.streamUrl ?? '', note: settings.sagunNote ?? '' },
  });

  const save = handleSubmit(async ({ stream, note }) => {
    if (stream.trim() !== '' && streamUrlOf(stream) === null) {
      setError('stream', { message: t('streamError') });
      return;
    }

    if (note.trim().length > SAGUN_NOTE_MAX_LENGTH) {
      setError('note', { message: t('noteTooLong', { most: SAGUN_NOTE_MAX_LENGTH }) });
      return;
    }

    const refused = await onSave({ isOpen, streamUrl: stream.trim(), sagunNote: note });

    setProblem(refused);
    setSaved(refused === null);
  });

  return (
    <View className="gap-4">
      <ListCard inset="leading" look="inset">
        <ListRow
          leading={<IconTile name="globe" tone={isOpen ? 'success' : 'neutral'} />}
          subtitle={t('openHint')}
          subtitleLines={2}
          title={t('open')}
          titleLines={2}
          trailing={
            <Switch
              accessibilityLabel={t('open')}
              isSelected={isOpen}
              onSelectedChange={(on) => {
                setOpen(on);
                setSaved(false);
              }}
            />
          }
        />
      </ListCard>
      <FormField
        control={control}
        description={t('streamHint')}
        kind="url"
        label={t('stream')}
        name="stream"
        placeholder="https://www.youtube.com/live/…"
      />
      <FormField
        control={control}
        description={t('sagunNoteHint')}
        kind="paragraph"
        label={t('sagunNote')}
        name="note"
      />
      {problem !== null && <Notice status="danger" title={problem} />}
      {isSaved && <Notice status="success" title={t('saved')} />}
      <Button isDisabled={formState.isSubmitting} onPress={() => void save()} size="lg">
        {t('save')}
      </Button>
    </View>
  );
}
