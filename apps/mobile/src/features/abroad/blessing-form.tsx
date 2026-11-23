import { BLESSING_MESSAGE_MAX_LENGTH, BLESSING_NAME_MAX_LENGTH } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { FormField, Notice } from '@mela/native/ui/form-field';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

/** A relative's blessing as typed: their name and a few words. */
export type TypedBlessing = { name: string; message: string };

type BlessingFormProps = {
  /** Sends it; a problem to show, or null once the family has it. */
  onSend: (blessing: TypedBlessing) => Promise<string | null>;
};

/**
 * A relative's blessing: a name and a few words, held for the family to let through (decision
 * 961). Nothing else is asked: no number, no email, so there's nothing to market to.
 */
export function BlessingForm({ onSend }: BlessingFormProps) {
  const t = useTranslations('abroad.page.bless');
  const [isSent, setSent] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, setError, formState } = useForm({
    defaultValues: { name: '', message: '' },
  });

  const send = handleSubmit(async ({ name, message }) => {
    if (name.trim() === '' || name.trim().length > BLESSING_NAME_MAX_LENGTH) {
      setError('name', { message: t('nameError') });
      return;
    }

    if (message.trim() === '' || message.trim().length > BLESSING_MESSAGE_MAX_LENGTH) {
      setError('message', { message: t('messageError') });
      return;
    }

    const refused = await onSend({ name: name.trim(), message: message.trim() });

    setProblem(refused);
    setSent(refused === null);
  });

  if (isSent) {
    return <Text className="text-base text-success">{t('sent')}</Text>;
  }

  return (
    <View className="gap-4">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormField control={control} isOnCard kind="name" label={t('name')} name="name" />
      <FormField
        control={control}
        description={t('messageHint', { most: BLESSING_MESSAGE_MAX_LENGTH })}
        isOnCard
        kind="paragraph"
        label={t('message')}
        name="message"
      />
      <Button isDisabled={formState.isSubmitting} onPress={() => void send()}>
        {t('send')}
      </Button>
    </View>
  );
}
