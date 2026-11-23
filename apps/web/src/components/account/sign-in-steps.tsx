'use client';

import { Form } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import type { LookupContactInput } from '@mela/contracts';
import { FieldsetUntilHydrated, FormTextField, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import {
  sendSignInCode,
  signInWithCode,
  signInWithPassword,
  verifyTwoStep,
} from '../../lib/buyer-auth';
import { CodeForm, ContactForm, Submit } from '../contact-code';
import { contactShown } from '../lookup-contact';

import { useAuthAttempt } from './use-auth-messages';

/** Better Auth's sign-in codes are six digits, by email and by text alike (decision 1034). */
const CODE = /^\d{6}$/;

/** The words the shared contact and code forms take, for signing in and adding a contact. */
export function useSignInLabels() {
  const t = useTranslations('account.signIn');

  return {
    contact: {
      switch: t('how'),
      byEmail: t('byEmail'),
      byPhone: t('byPhone'),
      email: t('email'),
      phone: t('phone'),
      country: t('country'),
      emailError: t('emailError'),
      phoneError: t('phoneError'),
      sendEmail: t('emailCode'),
      sendPhone: t('phoneCode'),
    },
    code: (contact: LookupContactInput) => ({
      lead:
        'phone' in contact
          ? t('codeLeadPhone', { phone: contactShown(contact) })
          : t('codeLeadEmail', { email: contactShown(contact) }),
      code: t('code'),
      submit: t('submit'),
      backEmail: t('backEmail'),
      backPhone: t('backPhone'),
    }),
    codeError: t('codeError'),
  };
}

export type ContactStepProps = { onSent: (contact: LookupContactInput) => void };

/** An email or a mobile, which gets the code. A new one makes the account (decision 1034). */
export function ContactStep({ onSent }: ContactStepProps) {
  const attempt = useAuthAttempt();
  const labels = useSignInLabels();

  return (
    <ContactForm
      labels={labels.contact}
      requestCode={async (contact) => (await attempt(() => sendSignInCode(contact))).problem}
      onSent={onSent}
    />
  );
}

export type CodeStepProps = {
  contact: LookupContactInput;
  onSignedIn: () => void;
  onBack: () => void;
};

/** The six digits, which sign the buyer in, or up the first time. */
export function CodeStep({ contact, onSignedIn, onBack }: CodeStepProps) {
  const attempt = useAuthAttempt();
  const labels = useSignInLabels();

  return (
    <CodeForm
      isTexted
      contact={contact}
      labels={labels.code(contact)}
      requestCode={async (sent) => (await attempt(() => sendSignInCode(sent))).problem}
      verify={async (typed) => {
        if (!CODE.test(typed)) {
          return labels.codeError;
        }

        const { problem } = await attempt(() => signInWithCode(contact, typed));

        if (problem === null) {
          onSignedIn();
        }

        return problem;
      }}
      onBack={onBack}
    />
  );
}

type PasswordForm = { email: string; password: string };

export type PasswordStepProps = { onSignedIn: () => void; onTwoStep: () => void };

/** For an account made with a password, as an organiser's is: then two-step, where it's on. */
export function PasswordStep({ onSignedIn, onTwoStep }: PasswordStepProps) {
  const t = useTranslations('account.signIn');
  const attempt = useAuthAttempt();
  const [error, setError] = useState<string | null>(null);
  const resolver = zodResolver(
    z.object({
      email: z.email({ error: t('emailError') }),
      password: z.string().min(1, { error: t('passwordError') }),
    }),
  );
  const { control, handleSubmit, formState } = useForm<PasswordForm>({
    resolver,
    defaultValues: { email: '', password: '' },
  });

  async function send({ email, password }: PasswordForm) {
    setError(null);

    const { problem, answer } = await attempt(() => signInWithPassword(email.trim(), password));

    if (problem !== null) {
      setError(problem);
    } else if (answer?.needsTwoStep === true) {
      onTwoStep();
    } else {
      onSignedIn();
    }
  }

  return (
    <Form
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(send)(event)}
    >
      <FieldsetUntilHydrated>
        <FormTextField
          autoComplete="username"
          control={control}
          label={t('email')}
          name="email"
          type="email"
        />
        <FormTextField
          autoComplete="current-password"
          control={control}
          label={t('password')}
          name="password"
          type="password"
        />
        {error && <Problem message={error} />}
        <Submit isPending={formState.isSubmitting} label={t('submit')} />
      </FieldsetUntilHydrated>
    </Form>
  );
}

type TwoStepForm = { code: string };

export type TwoStepStepProps = { onSignedIn: () => void };

/** An authenticator's code, or one of the account's backup codes. */
export function TwoStepStep({ onSignedIn }: TwoStepStepProps) {
  const t = useTranslations('account.signIn');
  const attempt = useAuthAttempt();
  const [error, setError] = useState<string | null>(null);
  const resolver = zodResolver(
    z.object({
      code: z
        .string()
        .trim()
        .min(6, { error: t('twoStepError') }),
    }),
  );
  const { control, handleSubmit, formState } = useForm<TwoStepForm>({
    resolver,
    defaultValues: { code: '' },
  });

  async function send({ code }: TwoStepForm) {
    setError(null);

    const { problem } = await attempt(() => verifyTwoStep(code.trim()));

    if (problem === null) {
      onSignedIn();
    } else {
      setError(problem);
    }
  }

  return (
    <Form
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(send)(event)}
    >
      <FieldsetUntilHydrated>
        <FormTextField
          autoComplete="one-time-code"
          control={control}
          label={t('twoStepCode')}
          name="code"
        />
        {error && <Problem message={error} />}
        <Submit isPending={formState.isSubmitting} label={t('submit')} />
      </FieldsetUntilHydrated>
    </Form>
  );
}
