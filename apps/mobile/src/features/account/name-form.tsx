import { FormField, Notice } from '@mela/native/ui/form-field';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

type NameFormProps = {
  name: string;
  /** Saves it; a problem to show, or null once it's saved. */
  onSave: (name: string) => Promise<string | null>;
};

/** The account's name, as organisers and families see it on tickets and bookings. */
export function NameForm({ name, onSave }: NameFormProps) {
  const t = useTranslations('account');
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, setError, formState } = useForm({ defaultValues: { name } });

  const save = handleSubmit(async ({ name: typed }) => {
    const trimmed = typed.trim();

    if (trimmed === '') {
      setError('name', { message: t('nameError') });
      return;
    }

    setProblem(await onSave(trimmed));
  });

  return (
    <View className="gap-4">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormField
        autoFocus
        control={control}
        description={t('nameLead')}
        // The sheet's own title says what this is; VoiceOver still reads the field's name.
        isLabelHidden
        kind="name"
        label={t('name')}
        name="name"
        onReturn={{ send: () => void save() }}
      />
      <Button isDisabled={formState.isSubmitting} onPress={() => void save()} size="lg">
        {t('save')}
      </Button>
    </View>
  );
}
