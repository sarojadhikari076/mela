import { zodResolver } from '@hookform/resolvers/zod';
import { changePasswordSchema, PASSWORD_MIN_LENGTH } from '@mela/contracts';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { FormField, FormGroup, Notice } from '../../shared/form-parts';

const RESOLVER = zodResolver(changePasswordSchema);

export type ChangePasswordFormProps = {
  /** Null once changed, else why not, in the account's language. */
  onSend: (currentPassword: string, newPassword: string) => Promise<string | null>;
};

/**
 * A new password (decision 1017), as the dashboard's Account › Security changes one: the current one
 * first, the keyboard already on it, then the new one twice, each Return moving on, as two groups of rows (decision 1080), and what
 * changing it does to the account's other devices under the second.
 */
export function ChangePasswordForm({ onSend }: ChangePasswordFormProps) {
  const t = useTranslations('security.password');
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState, setFocus } = useForm({
    resolver: RESOLVER,
    defaultValues: { currentPassword: '', password: '', confirmPassword: '' },
  });
  const submit = handleSubmit(async ({ currentPassword, password }) => {
    setProblem(null);
    setProblem(await onSend(currentPassword, password));
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup>
        <FormField
          autoFocus
          control={control}
          kind="password"
          label={t('current')}
          name="currentPassword"
          onReturn={{
            next: () => {
              setFocus('password');
            },
          }}
        />
      </FormGroup>
      <FormGroup footer={t('note')}>
        <FormField
          control={control}
          description={t('newHint', { count: PASSWORD_MIN_LENGTH })}
          kind="newPassword"
          label={t('new')}
          name="password"
          onReturn={{
            next: () => {
              setFocus('confirmPassword');
            },
          }}
        />
        <FormField
          control={control}
          kind="newPassword"
          label={t('again')}
          name="confirmPassword"
          onReturn={{ send: () => void submit() }}
        />
      </FormGroup>
      <Button
        isDisabled={formState.isSubmitting}
        onPress={() => {
          void submit();
        }}
      >
        {t('submit')}
      </Button>
    </View>
  );
}
