import { Text } from '@mela/native/text';
import { FormField, Notice as Problem } from '@mela/native/ui/form-field';
import { Icon, type IconName } from '@mela/native/ui/icon';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

/** What closing the account does, each in a line, as doc 09's erasure keeps and takes. */
const WHAT_HAPPENS: readonly { icon: IconName; key: 'goes' | 'orders' | 'families' | 'final' }[] = [
  { icon: 'person', key: 'goes' },
  { icon: 'order', key: 'orders' },
  { icon: 'function', key: 'families' },
  { icon: 'alert', key: 'final' },
];

export type DeleteAccountFormProps = {
  /** Where the code goes, as people read it: the address or the mobile it signs in with. */
  sentTo: string;
  /** Asks for the code; a problem to show, or null once it's on its way. */
  onAsk: () => Promise<string | null>;
  /** Deletes the account with the code, once confirmed; a problem to show, or null once done. */
  onDelete: (code: string) => Promise<string | null>;
};

/**
 * Closing a buyer account (doc 23's B6; decision 1048): what goes and what has to stay, then a
 * code sent to what the account signs in with, so nobody holding an unlocked phone can do it by
 * mistake. The code is one for this alone; signing out afterwards wipes the phone.
 */
export function DeleteAccountForm({ sentTo, onAsk, onDelete }: DeleteAccountFormProps) {
  const t = useTranslations('myData');
  const [isAsked, setIsAsked] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, setError, formState } = useForm({ defaultValues: { code: '' } });

  const ask = async () => {
    const said = await onAsk();

    setProblem(said);
    setIsAsked(said === null);
  };

  const remove = handleSubmit(async ({ code }) => {
    if (code.trim().length !== 6) {
      setError('code', { message: t('codeError') });
      return;
    }

    setProblem(await onDelete(code.trim()));
  });

  return (
    <View className="gap-6">
      <View className="gap-4">
        {WHAT_HAPPENS.map(({ icon, key }) => (
          <View className="flex-row gap-3" key={key}>
            <Icon name={icon} tone={key === 'final' ? 'danger' : 'muted'} />
            <Text className="flex-1 text-base text-foreground">{t(`happens.${key}`)}</Text>
          </View>
        ))}
      </View>
      {problem !== null && <Problem status="danger" title={problem} />}
      {isAsked ? (
        <View className="gap-4">
          <FormField
            autoFocus
            control={control}
            description={t('codeSent', { contact: sentTo })}
            kind="code"
            label={t('code')}
            name="code"
          />
          <Button
            isDisabled={formState.isSubmitting}
            onPress={() => void remove()}
            size="lg"
            variant="danger"
          >
            {t('deleteForGood')}
          </Button>
          <Button onPress={() => void ask()} size="sm" variant="ghost">
            {t('sendAgain')}
          </Button>
        </View>
      ) : (
        <View className="gap-3">
          <Text className="text-sm text-muted">{t('codeGoesTo', { contact: sentTo })}</Text>
          <Button onPress={() => void ask()} size="lg" variant="danger-soft">
            {t('sendCode')}
          </Button>
        </View>
      )}
    </View>
  );
}
