'use client';

import { ArrowRightToSquare } from '@gravity-ui/icons';
import { Form } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { signInSchema, type SignInInput } from '@mela/contracts';
import { FormTextField, Problem, PendingButton } from '@mela/ui';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { nextQuery } from '../../lib/auth-params';
import { authClient } from '../../lib/browser/auth-client';
import { useAuthCalls } from '../../lib/browser/use-auth-calls';
import { useResolver } from '../../lib/browser/use-resolver';
import { TextLink } from '../../shared/text-link';

export type SignInFormProps = {
  next?: Route;
  /** Signing in another account beside the one already signed in (decision 615). */
  adding?: boolean;
};

const RESOLVER = zodResolver(signInSchema);

export function SignInForm({ next = '/', adding = false }: SignInFormProps) {
  const t = useTranslations('auth.signIn');
  const { runAuthCallFor } = useAuthCalls();
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<SignInInput>({
    resolver: useResolver(RESOLVER),
    defaultValues: { email: '', password: '' },
    mode: 'onTouched',
  });

  async function signIn(values: SignInInput) {
    setFormError(null);

    const result = await runAuthCallFor(() => authClient.signIn.email(values));

    if (!result.ok) {
      setFormError(result.message);
      return;
    }

    // The password was right, and the account has 2FA, so there's no session until the code.
    if ('twoFactorRedirect' in result.data && result.data.twoFactorRedirect) {
      router.push(`${adding ? '/add-account' : '/sign-in'}/verify${nextQuery(next)}` as Route);
      return;
    }

    if (adding) {
      // Everything drawn so far, and every cached answer, was the other account's.
      window.location.assign(next);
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
      onSubmit={(event) => void handleSubmit(signIn)(event)}
    >
      {formError && <Problem message={formError} />}

      <FormTextField
        control={control}
        name="email"
        label={t('email')}
        type="email"
        autoComplete="email"
      />
      <FormTextField
        control={control}
        name="password"
        label={t('password')}
        type="password"
        autoComplete="current-password"
      />
      <TextLink
        className="-mt-2 self-end text-sm text-muted hover:text-foreground"
        href="/forgot-password"
      >
        {t('forgot')}
      </TextLink>

      <PendingButton
        icon={ArrowRightToSquare}
        fullWidth
        type="submit"
        isPending={formState.isSubmitting}
      >
        {t('submit')}
      </PendingButton>
    </Form>
  );
}
