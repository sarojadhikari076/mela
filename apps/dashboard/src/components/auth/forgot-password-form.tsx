'use client';

import { Envelope } from '@gravity-ui/icons';
import {
  AlertContent,
  AlertDescription,
  AlertIndicator,
  AlertRoot,
  AlertTitle,
  Form,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { forgotPasswordSchema, type ForgotPasswordInput } from '@mela/contracts';
import { FormTextField, Problem, PendingButton } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { authClient } from '../../lib/browser/auth-client';
import { useAuthCalls } from '../../lib/browser/use-auth-calls';
import { useResolver } from '../../lib/browser/use-resolver';

/** Says the same for every address, so it can't be used to find out who has an account. */
const RESOLVER = zodResolver(forgotPasswordSchema);

export function ForgotPasswordForm() {
  const t = useTranslations('auth');
  const { runAuthCall } = useAuthCalls();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<ForgotPasswordInput>({
    resolver: useResolver(RESOLVER),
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
          <AlertTitle>{t('forgot.sentTitle')}</AlertTitle>
          <AlertDescription>{t('forgot.sentBody', { email: sentTo })}</AlertDescription>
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
      {formError && <Problem message={formError} />}
      <FormTextField
        control={control}
        name="email"
        label={t('signIn.email')}
        type="email"
        autoComplete="email"
      />
      <PendingButton icon={Envelope} fullWidth type="submit" isPending={formState.isSubmitting}>
        {t('forgot.submit')}
      </PendingButton>
    </Form>
  );
}
