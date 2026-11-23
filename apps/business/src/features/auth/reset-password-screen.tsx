import { zodResolver } from '@hookform/resolvers/zod';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@mela/contracts';
import { AuthFrame } from '@mela/native/ui/auth-frame';
import { IconTile } from '@mela/native/ui/icon-tile';
import { Button } from 'heroui-native';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import { FormField, Notice } from '../../shared/form-parts';
import type { NewPasswordArgs, ResetResult } from '../../shared/password-reset';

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

  if (isDone) {
    return (
      <AuthFrame
        isNews
        lead={t('done')}
        mark={<IconTile name="checkCircle" size="lg" tone="success" />}
        title={t('doneTitle')}
      >
        <Button onPress={onDone} size="lg">
          {t('signIn')}
        </Button>
      </AuthFrame>
    );
  }

  if (token === null || isExpired) {
    return (
      <AuthFrame
        lead={t('lead')}
        mark={<IconTile name="link" size="lg" tone="warning" />}
        title={t('heading')}
      >
        <Notice status="danger" title={problem ?? t('incomplete')} />
        <Button onPress={onNewLink} size="lg">
          {t('newLink')}
        </Button>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame lead={t('lead')} mark={<IconTile name="lock" size="lg" />} title={t('heading')}>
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
      </View>
      <Button isDisabled={formState.isSubmitting} onPress={() => void reset()} size="lg">
        {t('submit')}
      </Button>
    </AuthFrame>
  );
}
