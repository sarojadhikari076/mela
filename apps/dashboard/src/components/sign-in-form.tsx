'use client';

import { ArrowRightToSquare } from '@gravity-ui/icons';
import { Button, Form, Spinner } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { signInSchema, type SignInInput } from '@ticketpulse/contracts';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { authClient, runAuthCall } from '../lib/auth-client';
import { FormError } from './form-error';
import { FormTextField } from './form-text-field';

export function SignInForm({ next = '/' }: { next?: Route }) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<SignInInput>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
    mode: 'onTouched',
  });

  async function signIn(values: SignInInput) {
    setFormError(null);

    const failure = await runAuthCall(() => authClient.signIn.email(values));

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
