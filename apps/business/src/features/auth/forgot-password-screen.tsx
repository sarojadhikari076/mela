import { zodResolver } from '@hookform/resolvers/zod';
import { BELOW_HEADER } from '@mela/native/screen';
import { AuthFrame } from '@mela/native/ui/auth-frame';
import { Icon } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { Button } from 'heroui-native';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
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

  if (sentTo !== null) {
    return (
      <AuthFrame
        edges={BELOW_HEADER}
        isNews
        lead={t('sentBody', { email: sentTo })}
        mark={<IconTile name="send" size="lg" tone="success" />}
        title={t('sentTitle')}
      >
        <Button onPress={onBackToSignIn} size="lg">
          {t('back')}
        </Button>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame
      edges={BELOW_HEADER}
      lead={t('lead')}
      mark={<IconTile name="mail" size="lg" />}
      title={t('heading')}
    >
      <View className="gap-4">
        {problem !== null && <Notice status="danger" title={problem} />}
        <FormField
          control={control}
          kind="email"
          label={signIn('email')}
          name="email"
          onReturn={{ send: () => void send() }}
        />
      </View>
      <Button isDisabled={formState.isSubmitting} onPress={() => void send()} size="lg">
        <Icon name="send" size={18} tone="accent-foreground" />
        <Button.Label>{t('submit')}</Button.Label>
      </Button>
    </AuthFrame>
  );
}
