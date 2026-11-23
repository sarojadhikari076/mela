import { zodResolver } from '@hookform/resolvers/zod';
import { AuthFrame } from '@mela/native/ui/auth-frame';
import { IconTile } from '@mela/native/ui/icon-tile';
import { MelaMark } from '@mela/native/ui/mark';
import { Button, LinkButton } from 'heroui-native';
import { useMemo, useState } from 'react';
import { useForm, type Control } from 'react-hook-form';
import { View } from 'react-native';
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
  /** To make an account instead, for someone new to Mela (decision 1022). */
  onSignUp?: () => void;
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
      <LinkButton className="-mt-1 self-end" onPress={onForgot} size="sm">
        {t('forgot')}
      </LinkButton>
    </>
  );
}

type StepMarkProps = { needsCode: boolean; isAdding: boolean };

/** Mela's mark to sign in; the step's own icon for the code, or for adding another account. */
function StepMark({ needsCode, isAdding }: StepMarkProps) {
  if (needsCode) {
    return <IconTile name="lock" size="lg" />;
  }

  return isAdding ? <IconTile name="addPerson" size="lg" /> : <MelaMark />;
}

type ActionsProps = {
  needsCode: boolean;
  isSubmitting: boolean;
  onSubmit: () => void;
  onCancel: (() => void) | undefined;
  onSignUp: (() => void) | undefined;
};

/** The one button that signs in or verifies, full width under the thumb, and the way back. */
function Actions({ needsCode, isSubmitting, onSubmit, onCancel, onSignUp }: ActionsProps) {
  const t = useTranslations('signIn');
  const words = useTranslations('signUp');

  return (
    <View className="gap-2">
      <Button isDisabled={isSubmitting} onPress={onSubmit} size="lg">
        {needsCode ? t('verify') : t('submit')}
      </Button>
      {onCancel && (
        <Button isDisabled={isSubmitting} onPress={onCancel} size="lg" variant="ghost">
          {t('cancel')}
        </Button>
      )}
      {onSignUp && !needsCode && (
        <Button isDisabled={isSubmitting} onPress={onSignUp} size="lg" variant="ghost">
          {words('createAccount')}
        </Button>
      )}
    </View>
  );
}

/** The dashboard's account, with its two-step, and the way to make one for someone new. */
export function SignInScreen({
  onSignIn,
  onForgotPassword,
  heading,
  lead,
  onCancel,
  initialEmail = '',
  onSignUp,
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
    <AuthFrame
      lead={needsCode ? t('codeLead') : (lead ?? t('lead'))}
      mark={<StepMark isAdding={heading !== undefined} needsCode={needsCode} />}
      title={heading ?? t('heading')}
    >
      <View className="gap-4">
        {problem !== null && <Notice status="danger" title={problem} />}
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
      </View>
      <Actions
        isSubmitting={formState.isSubmitting}
        needsCode={needsCode}
        onCancel={onCancel}
        onSignUp={onSignUp}
        onSubmit={() => void submit()}
      />
    </AuthFrame>
  );
}
