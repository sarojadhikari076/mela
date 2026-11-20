import { zodResolver } from '@hookform/resolvers/zod';
import { BELOW_HEADER, Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { Button } from 'heroui-native';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { KeyboardAvoidingView, View } from 'react-native';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import { FormField, Notice } from '../../shared/form-parts';

function emailSchemaWith(message: string) {
  return z.object({ email: z.string().trim().toLowerCase().pipe(z.email(message)) });
}

type EmailSchema = ReturnType<typeof emailSchemaWith>;

export type ForgotPasswordScreenProps = {
  /** Whatever was typed on the sign-in screen, so it needn't be typed twice. */
  initialEmail: string;
  /** Asks for the email; resolves with what to say if it couldn't be asked, else null. */
  onSend: (email: string) => Promise<string | null>;
  onBackToSignIn: () => void;
};

/**
 * A link to choose a new password, by email (decisions 253 and 992). It says the same for every
 * address, so it can't be used to find out who has an account, as on the dashboard.
 */
export function ForgotPasswordScreen({
  initialEmail,
  onSend,
  onBackToSignIn,
}: ForgotPasswordScreenProps) {
  const t = useTranslations('forgot');
  const signIn = useTranslations('signIn');
  const schema = useMemo(() => emailSchemaWith(signIn('emailError')), [signIn]);
  const [problem, setProblem] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<
    z.input<EmailSchema>,
    unknown,
    z.output<EmailSchema>
  >({ resolver: zodResolver(schema), defaultValues: { email: initialEmail } });

  const send = handleSubmit(async ({ email }) => {
    const failure = await onSend(email);

    setProblem(failure);

    if (failure === null) {
      setSentTo(email);
    }
  });

  return (
    <Screen edges={BELOW_HEADER}>
      <KeyboardAvoidingView behavior="padding" className="flex-1 gap-8 p-6">
        <View className="gap-2">
          <Text accessibilityRole="header" className="text-3xl font-bold text-foreground">
            {t('heading')}
          </Text>
          <Text className="text-base text-muted">{t('lead')}</Text>
        </View>

        {sentTo === null ? (
          <View className="gap-4">
            {problem !== null && <Notice status="danger" title={problem} />}
            <FormField
              control={control}
              kind="email"
              label={signIn('email')}
              name="email"
              onReturn={{ send: () => void send() }}
            />
            <Button isDisabled={formState.isSubmitting} onPress={() => void send()}>
              {t('submit')}
            </Button>
          </View>
        ) : (
          <View className="gap-4">
            <Notice status="success" title={t('sentTitle')}>
              {t('sentBody', { email: sentTo })}
            </Notice>
            <Button onPress={onBackToSignIn} variant="secondary">
              {t('back')}
            </Button>
          </View>
        )}
      </KeyboardAvoidingView>
    </Screen>
  );
}
