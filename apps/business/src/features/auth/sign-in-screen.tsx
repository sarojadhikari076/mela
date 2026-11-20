import { zodResolver } from '@hookform/resolvers/zod';
import { Screen } from '@mela/native/screen';
import { Button, Description, FieldError, Input, Label, TextField } from 'heroui-native';
import { useMemo, useState } from 'react';
import { Controller, useForm, type Control } from 'react-hook-form';
import { KeyboardAvoidingView, Text, View } from 'react-native';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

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
type FieldsControl = Control<z.input<FieldsSchema>, unknown, z.output<FieldsSchema>>;

type FieldsProps = { control: FieldsControl };

/**
 * Each input names itself for VoiceOver and TalkBack, which HeroUI Native's `Label` doesn't do
 * for it, and says what the phone's password manager should fill.
 */
function PasswordFields({ control }: FieldsProps) {
  const t = useTranslations('signIn');

  return (
    <>
      <Controller
        control={control}
        name="email"
        render={({ field, fieldState }) => (
          <TextField isInvalid={fieldState.invalid}>
            <Label>{t('email')}</Label>
            <Input
              accessibilityLabel={t('email')}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              onBlur={field.onBlur}
              onChangeText={field.onChange}
              textContentType="username"
              value={field.value}
            />
            <FieldError>{fieldState.error?.message}</FieldError>
          </TextField>
        )}
      />
      <Controller
        control={control}
        name="password"
        render={({ field, fieldState }) => (
          <TextField isInvalid={fieldState.invalid}>
            <Label>{t('password')}</Label>
            <Input
              accessibilityLabel={t('password')}
              autoComplete="current-password"
              onBlur={field.onBlur}
              onChangeText={field.onChange}
              secureTextEntry
              textContentType="password"
              value={field.value}
            />
            <FieldError>{fieldState.error?.message}</FieldError>
          </TextField>
        )}
      />
    </>
  );
}

/** The authenticator app's code, which the phone can fill from a text or the app itself. */
function CodeField({ control }: FieldsProps) {
  const t = useTranslations('signIn');

  return (
    <Controller
      control={control}
      name="code"
      render={({ field }) => (
        <TextField>
          <Label>{t('code')}</Label>
          <Input
            accessibilityLabel={t('code')}
            autoCapitalize="none"
            autoComplete="one-time-code"
            autoFocus
            onBlur={field.onBlur}
            onChangeText={field.onChange}
            textContentType="oneTimeCode"
            value={field.value}
          />
          <Description>{t('codeError')}</Description>
        </TextField>
      )}
    />
  );
}

export type SignInScreenProps = {
  onSignIn: (fields: SignInFields) => Promise<SignInResult>;
  /** In place of the app's name and promise, as for adding another account (decision 991). */
  heading?: string;
  lead?: string;
  /** A way back, for a sign-in that is not the only way into the app. */
  onCancel?: () => void;
};

/** The dashboard's account, with its two-step: someone has to have put you on a team. */
export function SignInScreen({ onSignIn, heading, lead, onCancel }: SignInScreenProps) {
  const t = useTranslations('signIn');
  const schema = useMemo(
    () => fieldsSchemaWith({ email: t('emailError'), password: t('passwordError') }),
    [t],
  );
  const [problem, setProblem] = useState<string | null>(null);
  const [needsCode, setNeedsCode] = useState(false);
  const { control, handleSubmit, formState } = useForm<
    z.input<FieldsSchema>,
    unknown,
    z.output<FieldsSchema>
  >({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '', code: '' },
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

        {problem !== null && (
          <View
            accessibilityLiveRegion="polite"
            accessibilityRole="alert"
            accessible
            className="rounded-lg bg-danger/10 p-3"
          >
            <Text className="text-danger">{problem}</Text>
          </View>
        )}

        <View className="gap-4">
          {needsCode ? <CodeField control={control} /> : <PasswordFields control={control} />}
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
