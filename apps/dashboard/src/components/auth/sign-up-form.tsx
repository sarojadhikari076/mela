'use client';

import { PersonPlus } from '@gravity-ui/icons';
import { Form } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { PASSWORD_MIN_LENGTH, signUpSchema, type SignUpInput } from '@mela/contracts';
import { FormTextField, Problem, PendingButton } from '@mela/ui';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { authClient } from '../../lib/browser/auth-client';
import { useAuthCalls } from '../../lib/browser/use-auth-calls';
import { useResolver } from '../../lib/browser/use-resolver';

export type SignUpFormProps = { next?: Route };

const RESOLVER = zodResolver(signUpSchema);

export function SignUpForm({ next = '/' }: SignUpFormProps) {
  const t = useTranslations('auth');
  const { runAuthCall } = useAuthCalls();
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<SignUpInput>({
    resolver: useResolver(RESOLVER),
    defaultValues: { name: '', email: '', password: '' },
    mode: 'onTouched',
  });

  async function signUp(values: SignUpInput) {
    setFormError(null);

    const failure = await runAuthCall(() => authClient.signUp.email(values));

    if (failure) {
      setFormError(failure);
      return;
    }

    router.replace(next);
    router.refresh();
  }

  return (
    <Form
      method="post"
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(signUp)(event)}
    >
      {formError && <Problem message={formError} />}

      <FormTextField control={control} name="name" label={t('signUp.name')} autoComplete="name" />
      <FormTextField
        control={control}
        name="email"
        label={t('signIn.email')}
        type="email"
        autoComplete="email"
      />
      <FormTextField
        control={control}
        name="password"
        label={t('signIn.password')}
        type="password"
        autoComplete="new-password"
        description={t('signUp.passwordHint', { count: PASSWORD_MIN_LENGTH })}
      />

      <PendingButton icon={PersonPlus} fullWidth type="submit" isPending={formState.isSubmitting}>
        {t('signUp.submit')}
      </PendingButton>
    </Form>
  );
}
