'use client';

import { PersonPlus } from '@gravity-ui/icons';
import { Button, Paragraph } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { PASSWORD_MIN_LENGTH, signUpSchema, type SignUpInput } from '@mela/contracts';
import { Form, FormTextField, PendingButton, Problem, useFocusOnChange } from '@mela/ui';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';

import { nextQuery } from '../../lib/auth-params';
import { authClient } from '../../lib/browser/auth-client';
import { useAuthCalls } from '../../lib/browser/use-auth-calls';
import { useResolver } from '../../lib/browser/use-resolver';
import { TextLink } from '../../shared/text-link';

import { AuthHeader } from './auth-header';
import { CodeSignIn } from './code-sign-in';
import { ConfirmEmailStep } from './confirm-email-step';
import { usePasswordSignIn } from './use-password-sign-in';

export type SignUpFormProps = {
  next?: Route;
  /** Google and Apple, above the form, while the form is showing. */
  before?: ReactNode;
  /** The terms line and the way to sign in instead, under the button. */
  after?: ReactNode;
};

const RESOLVER = zodResolver(signUpSchema);

/**
 * Name, email and password, then the emailed code on the same screen (decision 761). The values
 * stay in the form, so "Change email" comes back to them and the code step can sign in after.
 */
/** Email and password, the way a business has signed up (decision 761). */
function PasswordSignUp({ next = '/', before, after, switchWay }: PasswordSignUpProps) {
  const t = useTranslations('auth');
  const { runAuthCall } = useAuthCalls();
  const signIn = usePasswordSignIn({ next, adding: false });
  const [formError, setFormError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<SignUpInput | null>(null);
  const heading = useFocusOnChange(sentTo === null);
  const { control, handleSubmit, formState } = useForm<SignUpInput>({
    resolver: useResolver(RESOLVER),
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

    setSentTo(values);
  }

  if (sentTo) {
    return (
      <>
        <AuthHeader
          heading={t('confirmEmail.heading')}
          headingRef={heading}
          lead={t('confirmEmail.lead', { email: sentTo.email })}
        />
        <ConfirmEmailStep
          email={sentTo.email}
          onChangeEmail={() => {
            setSentTo(null);
          }}
          onConfirmed={async () => {
            const outcome = await signIn({ email: sentTo.email, password: sentTo.password });

            return outcome.kind === 'failed' ? outcome.message : null;
          }}
        />
        {/* Sign-up answers the same for an address with an account, so this is the way out. */}
        <Paragraph size="sm">
          {t.rich('signUp.haveAccount', {
            link: (chunks) => (
              <TextLink href={`/sign-in${nextQuery(next)}` as Route}>{chunks}</TextLink>
            ),
          })}
        </Paragraph>
      </>
    );
  }

  return (
    <>
      <AuthHeader heading={t('signUp.heading')} headingRef={heading} lead={t('signUp.lead')} />
      {before}
      <Form
        method="post"
        className="flex flex-col gap-4"
        validationBehavior="aria"
        onSubmit={(event) => void handleSubmit(signUp)(event)}
      >
        {formError && <Problem message={formError} />}

        <FormTextField control={control} name="name" label={t('signUp.name')} autoComplete="name" />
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
          autoComplete="new-password"
          description={t('signUp.passwordHint', { count: PASSWORD_MIN_LENGTH })}
        />

        <PendingButton icon={PersonPlus} fullWidth type="submit" isPending={formState.isSubmitting}>
          {t('signUp.submit')}
        </PendingButton>
      </Form>
      {switchWay}
      {after}
    </>
  );
}

type PasswordSignUpProps = SignUpFormProps & { switchWay: ReactNode };

/**
 * Making an account (ADR 0014, decision 1123): a code to a mobile or address first, as a family
 * comes, which makes the account when it comes back; or an email and password, as a business has.
 */
export function SignUpForm({ next = '/', before, after }: SignUpFormProps) {
  const t = useTranslations('auth');
  const router = useRouter();
  const [isByCode, setIsByCode] = useState(true);
  const switchWay = (
    <Button
      className="self-start"
      size="sm"
      variant="tertiary"
      onPress={() => {
        setIsByCode(!isByCode);
      }}
    >
      {isByCode ? t('code.withPassword') : t('code.withCode')}
    </Button>
  );

  if (!isByCode) {
    return <PasswordSignUp after={after} before={before} next={next} switchWay={switchWay} />;
  }

  return (
    <>
      <AuthHeader heading={t('signUp.heading')} lead={t('signUp.lead')} />
      {before}
      <CodeSignIn
        onSignedIn={() => {
          router.replace(next);
          router.refresh();
        }}
        onUsePassword={() => {
          // An account already on a team: it signs in with its password.
          router.push(`/sign-in${nextQuery(next)}` as Route);
        }}
      />
      {switchWay}
      {after}
    </>
  );
}
