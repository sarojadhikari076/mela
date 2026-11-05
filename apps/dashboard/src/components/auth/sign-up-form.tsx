'use client';

import { PersonPlus } from '@gravity-ui/icons';
import { Button, Form, Spinner } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { PASSWORD_MIN_LENGTH, signUpSchema, type SignUpInput } from '@ticketpulse/contracts';
import { FormTextField } from '@ticketpulse/ui';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { authClient, runAuthCall } from '../../lib/browser/auth-client';
import { FormError } from '../../shared/forms/form-error';

export type SignUpFormProps = { next?: Route };

export function SignUpForm({ next = '/' }: SignUpFormProps) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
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
      {formError && <FormError message={formError} />}

      <FormTextField control={control} name="name" label="Your name" autoComplete="name" />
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
        autoComplete="new-password"
        description={`At least ${PASSWORD_MIN_LENGTH} characters.`}
      />

      <Button fullWidth type="submit" isPending={formState.isSubmitting}>
        {({ isPending }) => (
          <>
            {isPending ? <Spinner color="current" size="sm" /> : <PersonPlus aria-hidden />}
            Create account
          </>
        )}
      </Button>
    </Form>
  );
}
