import { zodResolver } from '@hookform/resolvers/zod';
import { PASSWORD_MIN_LENGTH, setPasswordSchema, type SignInMethodNeeded } from '@mela/contracts';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { FormField, FormGroup, Notice } from '../../shared/form-parts';

const RESOLVER = zodResolver(setPasswordSchema);

export type FirstPasswordFormProps = SignInMethodNeeded & {
  /** Null once set, else why not, in the account's language. */
  onSend: (password: string) => Promise<string | null>;
};

/**
 * Decision 1058: an account made by a code sets a password before it owns an organisation or joins
 * a team, in the sheet it was in, and then carries on. A mobile's account has no address a
 * password could sign in with, so it is told to make its business account with an email instead.
 */
export function FirstPasswordForm({ canSetPassword, onSend }: FirstPasswordFormProps) {
  const t = useTranslations('security');
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState, setFocus } = useForm({
    resolver: RESOLVER,
    defaultValues: { password: '', confirmPassword: '' },
  });
  const submit = handleSubmit(async ({ password }) => {
    setProblem(null);
    setProblem(await onSend(password));
  });

  if (!canSetPassword) {
    return (
      <Notice status="warning" title={t('firstPassword.title')}>
        {t('firstPassword.mobileBody')}
      </Notice>
    );
  }

  return (
    <View className="gap-5">
      <Notice status="warning" title={t('firstPassword.title')}>
        {t('firstPassword.body')}
      </Notice>
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup>
        <FormField
          autoFocus
          control={control}
          description={t('password.newHint', { count: PASSWORD_MIN_LENGTH })}
          kind="newPassword"
          label={t('password.new')}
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
          label={t('password.again')}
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
        {t('firstPassword.submit')}
      </Button>
    </View>
  );
}
