import { zodResolver } from '@hookform/resolvers/zod';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@mela/contracts';
import { Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { Button } from 'heroui-native';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { KeyboardAvoidingView, View } from 'react-native';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import { FormField, Notice } from '../../shared/form-parts';

import type { NewPasswordArgs, ResetResult } from './password-reset';

type PasswordMessages = { tooShort: string; tooLong: string; differ: string };

/** The dashboard's rules for a new password, in the reader's words. */
function passwordsSchemaWith(messages: PasswordMessages) {
  return z
    .object({
      password: z
        .string()
        .min(PASSWORD_MIN_LENGTH, messages.tooShort)
        .max(PASSWORD_MAX_LENGTH, messages.tooLong),
      confirmPassword: z.string(),
    })
    .refine(({ password, confirmPassword }) => password === confirmPassword, {
      path: ['confirmPassword'],
      message: messages.differ,
    });
}

type PasswordsSchema = ReturnType<typeof passwordsSchemaWith>;

export type ResetPasswordScreenProps = {
  /** From the email's link, after its `#`; null when the link came without one. */
  token: string | null;
  onReset: (fields: NewPasswordArgs) => Promise<ResetResult>;
  /** The link is incomplete, used or too old: ask for another. */
  onNewLink: () => void;
  /** The password is changed and every device signed out: on to signing in with it. */
  onDone: () => void;
};

/**
 * Choosing a new password from the emailed link (decisions 253 and 992). It signs out every
 * device, which the screen says before and after. A used or old link offers a new one.
 */
export function ResetPasswordScreen({
  token,
  onReset,
  onNewLink,
  onDone,
}: ResetPasswordScreenProps) {
  const t = useTranslations('reset');
  const schema = useMemo(
    () =>
      passwordsSchemaWith({
        tooShort: t('tooShort', { count: PASSWORD_MIN_LENGTH }),
        tooLong: t('tooLong', { count: PASSWORD_MAX_LENGTH }),
        differ: t('differ'),
      }),
    [t],
  );
  const [problem, setProblem] = useState<string | null>(null);
  const [isExpired, setIsExpired] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const { control, handleSubmit, formState, setFocus } = useForm<
    z.input<PasswordsSchema>,
    unknown,
    z.output<PasswordsSchema>
  >({ resolver: zodResolver(schema), defaultValues: { password: '', confirmPassword: '' } });

  const reset = handleSubmit(async ({ password }) => {
    if (token === null) {
      return;
    }

    const result = await onReset({ token, password });

    setProblem(result.problem);
    setIsExpired(result.isExpired);
    setIsDone(result.problem === null);
  });

  function body() {
    if (isDone) {
      return <Button onPress={onDone}>{t('signIn')}</Button>;
    }

    if (token === null || isExpired) {
      return (
        <View className="gap-4">
          <Notice status="danger" title={problem ?? t('incomplete')} />
          <Button onPress={onNewLink} variant="secondary">
            {t('newLink')}
          </Button>
        </View>
      );
    }

    return (
      <View className="gap-4">
        {problem !== null && <Notice status="danger" title={problem} />}
        <FormField
          control={control}
          description={t('hint', { count: PASSWORD_MIN_LENGTH })}
          kind="newPassword"
          label={t('newPassword')}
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
          onReturn={{ send: () => void reset() }}
        />
        <Button isDisabled={formState.isSubmitting} onPress={() => void reset()}>
          {t('submit')}
        </Button>
      </View>
    );
  }

  return (
    <Screen>
      <KeyboardAvoidingView behavior="padding" className="flex-1 justify-center gap-8 p-6">
        <View className="gap-2">
          <Text accessibilityRole="header" className="text-3xl font-bold text-foreground">
            {isDone ? t('doneTitle') : t('heading')}
          </Text>
          <Text className="text-base text-muted">{isDone ? t('done') : t('lead')}</Text>
        </View>
        {body()}
      </KeyboardAvoidingView>
    </Screen>
  );
}
