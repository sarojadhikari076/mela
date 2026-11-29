import { zodResolver } from '@hookform/resolvers/zod';
import { AuthFrame } from '@mela/native/ui/auth-frame';
import { IconTile } from '@mela/native/ui/icon-tile';
import { Button } from 'heroui-native';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { FormField, Notice } from '../../shared/form-parts';

import { nameSchemaWith } from './name-schema';

export type NameScreenProps = {
  /** Null once the name is saved, else why not. */
  onSend: (name: string) => Promise<string | null>;
  /** Out of the app, for someone who would rather not go on. */
  onSignOut: () => void;
};

/**
 * A new account's first screen after its code (ADR 0015): a code makes the account with no name,
 * and the people it works with see one, so it is asked before anything else.
 */
export function NameScreen({ onSend, onSignOut }: NameScreenProps) {
  const t = useTranslations('welcome');
  const [problem, setProblem] = useState<string | null>(null);
  const schema = useMemo(() => nameSchemaWith(t('nameError')), [t]);
  const { control, handleSubmit, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: '' },
  });
  const submit = handleSubmit(async ({ name }) => {
    setProblem(null);
    setProblem(await onSend(name.trim()));
  });

  return (
    <AuthFrame lead={t('lead')} mark={<IconTile name="addPerson" size="lg" />} title={t('title')}>
      <View className="gap-4">
        {problem !== null && <Notice status="danger" title={problem} />}
        <FormField
          autoFocus
          control={control}
          kind="name"
          label={t('name')}
          name="name"
          onReturn={{ send: () => void submit() }}
        />
      </View>
      <View className="gap-2">
        <Button isDisabled={formState.isSubmitting} onPress={() => void submit()} size="lg">
          {t('continue')}
        </Button>
        <Button onPress={onSignOut} size="lg" variant="ghost">
          {t('signOut')}
        </Button>
      </View>
    </AuthFrame>
  );
}
