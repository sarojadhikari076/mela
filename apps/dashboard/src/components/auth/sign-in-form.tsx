'use client';

import { ArrowRightToSquare } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { signInSchema, type SignInInput } from '@mela/contracts';
import { Form, FormTextField, PendingButton, Problem, useFocusOnChange } from '@mela/ui';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { useForm, type Control } from 'react-hook-form';

import { useResolver } from '../../lib/browser/use-resolver';
import { TextLink } from '../../shared/text-link';

import { AuthHeader } from './auth-header';
import { CodeSignIn } from './code-sign-in';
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
  /** A code first, for someone headed into Mine, as a family is (decision 1125). */
  startByCode?: boolean;
  after?: ReactNode;
};

const RESOLVER = zodResolver(signInSchema);

/** Where a code's sign-in lands: the next page, or a full load for a second account's session. */
function useSignedInByCode(next: Route, adding: boolean) {
  const router = useRouter();

  return () => {
    if (adding) {
      // A second account's session is the newest; a full load reads it, as a password's does.
      window.location.assign(next);
    } else {
      router.replace(next);
      router.refresh();
    }
  };
}

type SwitchWayProps = { isByCode: boolean; onSwitch: () => void };

/** The other way in: a code instead of the password, or the password instead of a code. */
function SwitchWay({ isByCode, onSwitch }: SwitchWayProps) {
  const t = useTranslations('auth.code');

  return (
    <Button className="self-start" size="sm" variant="tertiary" onPress={onSwitch}>
      {isByCode ? t('withPassword') : t('withCode')}
    </Button>
  );
}

type PasswordFieldsProps = { control: Control<SignInInput> };

/** The address and the password, with the way to a new one under it. */
function PasswordFields({ control }: PasswordFieldsProps) {
  const t = useTranslations('auth.signIn');

  return (
    <>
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
    </>
  );
}

/**
 * Email and password, or a code to a mobile or address instead (decision 1123). An address not yet
 * confirmed gets its code on the same screen and signs in once it is in (decision 761), so an
 * account made before verification existed isn't stuck.
 */
export function SignInForm({
  heading,
  lead,
  next = '/',
  adding = false,
  before,
  after,
  startByCode = false,
}: SignInFormProps) {
  const t = useTranslations('auth');
  const signIn = usePasswordSignIn({ next, adding });
  const [formError, setFormError] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState<SignInInput | null>(null);
  const [isByCode, setIsByCode] = useState(startByCode);
  const signedInByCode = useSignedInByCode(next, adding);
  const switchWays = () => {
    setFormError(null);
    setIsByCode(!isByCode);
  };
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

  const switchWay = <SwitchWay isByCode={isByCode} onSwitch={switchWays} />;

  if (isByCode) {
    return (
      <>
        <AuthHeader heading={heading} headingRef={headingRef} lead={lead} />
        {before}
        <CodeSignIn
          onSignedIn={signedInByCode}
          onUsePassword={(why) => {
            setIsByCode(false);
            setFormError(why);
          }}
        />
        {switchWay}
        {after}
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

        <PasswordFields control={control} />

        <PendingButton
          icon={ArrowRightToSquare}
          fullWidth
          type="submit"
          isPending={formState.isSubmitting}
        >
          {t('signIn.submit')}
        </PendingButton>
      </Form>
      {switchWay}
      {after}
    </>
  );
}
