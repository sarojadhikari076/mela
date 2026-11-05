'use client';

import { Key } from '@gravity-ui/icons';
import { Button, Form, Spinner } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  PASSWORD_MIN_LENGTH,
  resetPasswordSchema,
  type ResetPasswordInput,
} from '@ticketpulse/contracts';
import { FormTextField } from '@ticketpulse/ui';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';

import { authClient, runAuthCallFor } from '../../lib/browser/auth-client';
import { takeFragmentToken } from '../../lib/browser/fragment-token';
import { FormError } from '../../shared/forms/form-error';
import { TextLink } from '../../shared/text-link';

const TOKEN_KEY = 'password-reset-token';
const EXPIRED = 'This link has expired or been used. Ask for a new one, and use the newest email.';

function clearToken() {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // Nothing was stored, so there's nothing to clear.
  }
}

export function ResetPasswordForm() {
  const router = useRouter();
  /** Undefined until the browser has read the fragment, which the server never sees. */
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
    mode: 'onTouched',
  });

  useEffect(() => {
    const read = takeFragmentToken(TOKEN_KEY);

    // After the effect, because the fragment only exists in the browser.
    queueMicrotask(() => {
      setToken(read);
    });
  }, []);

  async function reset({ password }: ResetPasswordInput) {
    if (!token) {
      return;
    }

    setFormError(null);

    const result = await runAuthCallFor(() =>
      authClient.resetPassword({ token, newPassword: password }),
    );

    if (!result.ok) {
      setFormError(result.message);
      return;
    }

    clearToken();
    // Every session was signed out, including this browser's, so the new password is needed now.
    router.replace('/sign-in?reset=done');
    router.refresh();
  }

  if (token === undefined) {
    return <Spinner className="self-center" />;
  }

  if (token === null || formError === EXPIRED) {
    return (
      <div className="flex flex-col gap-4">
        <FormError
          message={
            token === null
              ? "This link isn't complete. Open it from the email again, or ask for a new one."
              : EXPIRED
          }
        />
        <TextLink href="/forgot-password">Send me a new link</TextLink>
      </div>
    );
  }

  return (
    <Form
      method="post"
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(reset)(event)}
    >
      {formError && <FormError message={formError} />}
      <FormTextField
        autoComplete="new-password"
        control={control}
        description={`At least ${PASSWORD_MIN_LENGTH} characters.`}
        label="New password"
        name="password"
        type="password"
      />
      <FormTextField
        autoComplete="new-password"
        control={control}
        label="Type it again"
        name="confirmPassword"
        type="password"
      />
      <Button fullWidth type="submit" isPending={formState.isSubmitting}>
        {({ isPending }) => (
          <>
            {isPending ? <Spinner color="current" size="sm" /> : <Key aria-hidden />}
            Set new password
          </>
        )}
      </Button>
    </Form>
  );
}
