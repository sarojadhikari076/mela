'use client';

import { ArrowRightToSquare } from '@gravity-ui/icons';
import { Form } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { signInSchema, type SignInInput } from '@mela/contracts';
import { FormTextField, Problem, PendingButton, useFocusOnChange } from '@mela/ui';
import type { Route } from 'next';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';

import { useResolver } from '../../lib/browser/use-resolver';
import { TextLink } from '../../shared/text-link';

import { AuthHeader } from './auth-header';
import { ConfirmEmailStep } from './confirm-email-step';
import { usePasswordSignIn } from './use-password-sign-in';

export type SignInFormProps = {
  heading: string;
  lead?: ReactNode;
  next?: Route;
  /** Signing in another account beside the one already signed in (decision 615). */
  adding?: boolean;
  /** Notices and Google and Apple, above the form, while the form is showing. */
  before?: ReactNode;
  after?: ReactNode;
};

const RESOLVER = zodResolver(signInSchema);

/**
 * Email and password. An address not yet confirmed gets its code on the same screen and signs in
 * once it is in (decision 761), so an account made before verification existed isn't stuck.
 */
export function SignInForm({
  heading,
  lead,
  next = '/',
  adding = false,
  before,
  after,
}: SignInFormProps) {
  const t = useTranslations('auth');
  const signIn = usePasswordSignIn({ next, adding });
  const [formError, setFormError] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState<SignInInput | null>(null);
  const headingRef = useFocusOnChange(unconfirmed === null);
  const { control, handleSubmit, formState } = useForm<SignInInput>({
    resolver: useResolver(RESOLVER),
    defaultValues: { email: '', password: '' },
    mode: 'onTouched',
  });

  async function submit(values: SignInInput) {
    setFormError(null);

    const outcome = await signIn(values);

    if (outcome.kind === 'unconfirmed') {
      setUnconfirmed(values);
    } else if (outcome.kind === 'failed') {
      setFormError(outcome.message);
    }
  }

  if (unconfirmed) {
    return (
      <>
        <AuthHeader
          heading={t('confirmEmail.heading')}
          headingRef={headingRef}
          lead={t('confirmEmail.lead', { email: unconfirmed.email })}
        />
        <ConfirmEmailStep
          email={unconfirmed.email}
          onChangeEmail={() => {
            setUnconfirmed(null);
          }}
          onConfirmed={async () => {
            const outcome = await signIn(unconfirmed);

            return outcome.kind === 'failed' ? outcome.message : null;
          }}
        />
      </>
    );
  }

  return (
    <>
      <AuthHeader heading={heading} headingRef={headingRef} lead={lead} />
      {before}
      <Form
        method="post"
        className="flex flex-col gap-4"
        validationBehavior="aria"
        onSubmit={(event) => void handleSubmit(submit)(event)}
      >
        {formError && <Problem message={formError} />}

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
          autoComplete="current-password"
        />
        <TextLink
          className="-mt-2 self-end text-sm text-muted hover:text-foreground"
          href="/forgot-password"
        >
          {t('signIn.forgot')}
        </TextLink>

        <PendingButton
          icon={ArrowRightToSquare}
          fullWidth
          type="submit"
          isPending={formState.isSubmitting}
        >
          {t('signIn.submit')}
        </PendingButton>
      </Form>
      {after}
    </>
  );
}
