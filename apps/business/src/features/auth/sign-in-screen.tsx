import { zodResolver } from '@hookform/resolvers/zod';
import { Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { Button, LinkButton } from 'heroui-native';
import { useMemo, useState } from 'react';
import { useForm, type Control } from 'react-hook-form';
import { KeyboardAvoidingView, View } from 'react-native';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import { FormField, Notice } from '../../shared/form-parts';

import type { SignInFields, SignInResult } from './sign-in';

type FieldMessages = { email: string; password: string };

/** Made where the words are known, because a schema's own message beats any error map. */
function fieldsSchemaWith(messages: FieldMessages) {
  return z.object({
    email: z.string().trim().toLowerCase().pipe(z.email(messages.email)),
    password: z.string().min(1, messages.password),
    code: z.string().transform((code) => code.replace(/\s/g, '')),
  });
}

type FieldsSchema = ReturnType<typeof fieldsSchemaWith>;

export type SignInScreenProps = {
  onSignIn: (fields: SignInFields) => Promise<SignInResult>;
  /** To choose a new password by email, with whatever address is typed so far (decision 992). */
  onForgotPassword: (email: string) => void;
  /** In place of the app's name and promise, as for adding another account (decision 991). */
  heading?: string;
  lead?: string;
  /** A way back, for a sign-in that is not the only way into the app. */
  onCancel?: () => void;
  /** Filled in already, as for the address an invitation is for (decision 994). */
  initialEmail?: string;
};

type PasswordFieldsProps = {
  control: Control<z.input<FieldsSchema>, unknown, z.output<FieldsSchema>>;
  onMoveOn: () => void;
  onSend: () => void;
  onForgot: () => void;
};

/** The address and password, Return moving from one to the other and then signing in. */
function PasswordFields({ control, onMoveOn, onSend, onForgot }: PasswordFieldsProps) {
  const t = useTranslations('signIn');

  return (
    <>
      <FormField
        control={control}
        kind="email"
        label={t('email')}
        name="email"
        onReturn={{ next: onMoveOn }}
      />
      <FormField
        control={control}
        kind="password"
        label={t('password')}
        name="password"
        onReturn={{ send: onSend }}
      />
      <LinkButton className="self-start" onPress={onForgot} size="sm">
        {t('forgot')}
      </LinkButton>
    </>
  );
}

/** The dashboard's account, with its two-step: someone has to have put you on a team. */
export function SignInScreen({
  onSignIn,
  onForgotPassword,
  heading,
  lead,
  onCancel,
  initialEmail = '',
}: SignInScreenProps) {
  const t = useTranslations('signIn');
  const schema = useMemo(
    () => fieldsSchemaWith({ email: t('emailError'), password: t('passwordError') }),
    [t],
  );
  const [problem, setProblem] = useState<string | null>(null);
  const [needsCode, setNeedsCode] = useState(false);
  const { control, handleSubmit, formState, getValues, setFocus } = useForm<
    z.input<FieldsSchema>,
    unknown,
    z.output<FieldsSchema>
  >({
    resolver: zodResolver(schema),
    defaultValues: { email: initialEmail, password: '', code: '' },
  });

  const submit = handleSubmit(async ({ email, password, code }) => {
    if (needsCode && code === '') {
      setProblem(t('codeError'));
      return;
    }

    const result = await onSignIn({ email, password, ...(needsCode && { code }) });

    setProblem(result.problem);
    setNeedsCode(result.needsCode);
  });

  return (
    <Screen>
      <KeyboardAvoidingView
        // Padding on Android too: an Expo 58 app draws edge to edge, so the window no longer
        // shrinks for the keyboard and the fields would sit under it (decision 989).
        behavior="padding"
        className="flex-1 justify-center gap-8 p-6"
      >
        <View className="gap-2">
          <Text accessibilityRole="header" className="text-3xl font-bold text-foreground">
            {heading ?? t('heading')}
          </Text>
          <Text className="text-base text-muted">
            {needsCode ? t('codeLead') : (lead ?? t('lead'))}
          </Text>
        </View>

        {problem !== null && <Notice status="danger" title={problem} />}

        <View className="gap-4">
          {needsCode ? (
            <FormField
              autoFocus
              control={control}
              description={t('codeError')}
              kind="code"
              label={t('code')}
              name="code"
              onReturn={{ send: () => void submit() }}
            />
          ) : (
            <PasswordFields
              control={control}
              onForgot={() => {
                onForgotPassword(getValues('email').trim());
              }}
              onMoveOn={() => {
                setFocus('password');
              }}
              onSend={() => void submit()}
            />
          )}
          <Button isDisabled={formState.isSubmitting} onPress={() => void submit()}>
            {needsCode ? t('verify') : t('submit')}
          </Button>
          {onCancel && (
            <Button isDisabled={formState.isSubmitting} onPress={onCancel} variant="tertiary">
              {t('cancel')}
            </Button>
          )}
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}
