'use client';

import { ArrowRightToSquare } from '@gravity-ui/icons';
import { Button, Form, Spinner } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { signInSchema, type SignInInput } from '@ticketpulse/contracts';
import { FormTextField } from '@ticketpulse/ui';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { nextQuery } from '../../lib/auth-params';
import { authClient, runAuthCallFor } from '../../lib/browser/auth-client';
import { FormError } from '../../shared/forms/form-error';
import { TextLink } from '../../shared/text-link';

export type SignInFormProps = { next?: Route };

export function SignInForm({ next = '/' }: SignInFormProps) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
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
      router.push(`/sign-in/verify${nextQuery(next)}` as Route);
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
      {formError && <FormError message={formError} />}

      <FormTextField
        control={control}
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
      />
      <FormTextField
        control={control}
        name="password"
        label="Password"
        type="password"
        autoComplete="current-password"
      />
      <TextLink
        className="-mt-2 self-end text-sm text-muted hover:text-foreground"
        href="/forgot-password"
      >
        Forgot password?
      </TextLink>

      <Button fullWidth type="submit" isPending={formState.isSubmitting}>
        {({ isPending }) => (
          <>
            {isPending ? <Spinner color="current" size="sm" /> : <ArrowRightToSquare aria-hidden />}
            Sign in
          </>
        )}
      </Button>
    </Form>
  );
}
