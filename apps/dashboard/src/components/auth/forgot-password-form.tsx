'use client';

import { Envelope } from '@gravity-ui/icons';
import {
  AlertContent,
  AlertDescription,
  AlertIndicator,
  AlertRoot,
  AlertTitle,
  Button,
  Form,
  Spinner,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { forgotPasswordSchema, type ForgotPasswordInput } from '@ticketpulse/contracts';
import { FormTextField } from '@ticketpulse/ui';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { authClient, runAuthCall } from '../../lib/browser/auth-client';
import { FormError } from '../../shared/forms/form-error';

/** Says the same for every address, so it can't be used to find out who has an account. */
export function ForgotPasswordForm() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
    mode: 'onTouched',
  });

  async function send({ email }: ForgotPasswordInput) {
    setFormError(null);

    const failure = await runAuthCall(() =>
      authClient.requestPasswordReset({
        email,
        redirectTo: `${window.location.origin}/reset-password`,
      }),
    );

    if (failure) {
      setFormError(failure);
      return;
    }

    setSentTo(email);
  }

  if (sentTo) {
    return (
      <AlertRoot status="success">
        <AlertIndicator />
        <AlertContent>
          <AlertTitle>Check your email</AlertTitle>
          <AlertDescription>
            If {sentTo} has a TicketPulse account, a link to choose a new password is on its way. It
            works once, for 30 minutes. Nothing there? Check spam, or try again in a minute.
          </AlertDescription>
        </AlertContent>
      </AlertRoot>
    );
  }

  return (
    <Form
      method="post"
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(send)(event)}
    >
      {formError && <FormError message={formError} />}
      <FormTextField
        control={control}
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
      />
      <Button fullWidth type="submit" isPending={formState.isSubmitting}>
        {({ isPending }) => (
          <>
            {isPending ? <Spinner color="current" size="sm" /> : <Envelope aria-hidden />}
            Send reset link
          </>
        )}
      </Button>
    </Form>
  );
}
