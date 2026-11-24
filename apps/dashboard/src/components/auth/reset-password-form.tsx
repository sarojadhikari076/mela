'use client';

import { Key } from '@gravity-ui/icons';
import { Spinner } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { PASSWORD_MIN_LENGTH, resetPasswordSchema, type ResetPasswordInput } from '@mela/contracts';
import { Form, FormTextField, PendingButton, Problem } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';

import { authClient } from '../../lib/browser/auth-client';
import { takeFragmentToken } from '../../lib/browser/fragment-token';
import { useAuthCalls } from '../../lib/browser/use-auth-calls';
import { useResolver } from '../../lib/browser/use-resolver';
import { TextLink } from '../../shared/text-link';

const TOKEN_KEY = 'password-reset-token';
const RESOLVER = zodResolver(resetPasswordSchema);

function clearToken() {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // Nothing was stored, so there's nothing to clear.
  }
}

export function ResetPasswordForm() {
  const t = useTranslations('auth.reset');
  const hint = useTranslations('auth.signUp');
  const { messages, runAuthCallFor } = useAuthCalls();
  const router = useRouter();
  /** Undefined until the browser has read the fragment, which the server never sees. */
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<ResetPasswordInput>({
    resolver: useResolver(RESOLVER),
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

  // Compared with the same words the call gave, so it holds in either language.
  const expired = messages.byCode.INVALID_TOKEN;

  if (token === null || formError === expired) {
    return (
      <div className="flex flex-col gap-4">
        <Problem message={token === null ? t('incomplete') : expired} />
        <TextLink href="/forgot-password">{t('newLink')}</TextLink>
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
      {formError && <Problem message={formError} />}
      <FormTextField
        autoComplete="new-password"
        control={control}
        description={hint('passwordHint', { count: PASSWORD_MIN_LENGTH })}
        label={t('newPassword')}
        name="password"
        type="password"
      />
      <FormTextField
        autoComplete="new-password"
        control={control}
        label={t('again')}
        name="confirmPassword"
        type="password"
      />
      <PendingButton icon={Key} fullWidth type="submit" isPending={formState.isSubmitting}>
        {t('submit')}
      </PendingButton>
    </Form>
  );
}
