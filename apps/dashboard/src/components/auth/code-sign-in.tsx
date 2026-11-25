'use client';

import { ArrowLeft, Comment } from '@gravity-ui/icons';
import { Button, Paragraph } from '@heroui/react';
import {
  authFailureMessage,
  phoneSchema,
  SMS_COUNTRY_CODES,
  SMS_DIAL_CODES,
  type SmsCountry,
} from '@mela/contracts';
import { Announce, Form, FormTextField, PendingButton, Problem, Segmented } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { sendSignInCode, signInWithCode, type CodeContact } from '../../lib/browser/code-sign-in';
import { useAuthCalls } from '../../lib/browser/use-auth-calls';
import { CodeInput } from '../../shared/forms/code-input';
import { FormSelectField } from '../../shared/forms/form-select-field';

/** As long as the API's own limit allows three a minute, with room to read the text. */
const RESEND_WAIT_SECONDS = 30;
const CODE_LENGTH = 6;

type ContactValues = { kind: 'phone' | 'email'; country: SmsCountry; phone: string; email: string };

const DEFAULTS: ContactValues = { kind: 'phone', country: 'NP', phone: '', email: '' };

/** Counts down to when another code may be asked for. */
function useCountdown(): [number, () => void] {
  const [left, setLeft] = useState(RESEND_WAIT_SECONDS);

  useEffect(() => {
    if (left <= 0) {
      return undefined;
    }

    const timer = setTimeout(() => {
      setLeft((seconds) => seconds - 1);
    }, 1000);

    return () => {
      clearTimeout(timer);
    };
  }, [left]);

  return [
    left,
    () => {
      setLeft(RESEND_WAIT_SECONDS);
    },
  ];
}

/** The seven countries Mela texts, Nepal first, each with its dialling code. */
function useCountryOptions() {
  const names = useTranslations('countryNames');

  return useMemo(
    () =>
      SMS_COUNTRY_CODES.map((code) => ({
        value: code,
        label: `${names(code)} +${SMS_DIAL_CODES[code]}`,
      })),
    [names],
  );
}

type ContactStepProps = { onSent: (contact: CodeContact) => void };

/** A mobile or an address, which gets the code. A new one makes the account (decision 1034). */
function ContactStep({ onSent }: ContactStepProps) {
  const t = useTranslations('auth.code');
  const { messages } = useAuthCalls();
  const countries = useCountryOptions();
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, setError, setValue, formState } = useForm<ContactValues>({
    defaultValues: DEFAULTS,
  });
  const kind = useWatch({ control, name: 'kind' });

  async function send(values: ContactValues) {
    setProblem(null);

    const typed = values.phone.replace(/\s/g, '');

    if (values.kind === 'phone' && !phoneSchema.safeParse(typed).success) {
      setError('phone', { message: t('phoneError') });
      return;
    }

    if (values.kind === 'email' && !z.email().safeParse(values.email.trim()).success) {
      setError('email', { message: t('emailError') });
      return;
    }

    const contact: CodeContact =
      values.kind === 'phone'
        ? { kind: 'phone', phone: typed, country: values.country }
        : { kind: 'email', email: values.email.trim() };

    try {
      const { error } = await sendSignInCode(contact);

      if (error) {
        setProblem(authFailureMessage(error, messages));
        return;
      }

      onSent(contact);
    } catch {
      setProblem(messages.unreachable);
    }
  }

  return (
    <Form
      method="post"
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(send)(event)}
    >
      {problem && <Problem message={problem} />}
      <Segmented
        label={t('by')}
        options={[
          { id: 'phone', label: t('byPhone') },
          { id: 'email', label: t('byEmail') },
        ]}
        value={kind}
        onChange={(next) => {
          setValue('kind', next === 'email' ? 'email' : 'phone');
          setProblem(null);
        }}
      />
      {kind === 'phone' ? (
        <div className="flex flex-col gap-4">
          <FormSelectField
            control={control}
            label={t('country')}
            name="country"
            options={countries}
          />
          <FormTextField
            autoComplete="tel-national"
            control={control}
            description={t('phoneHint')}
            inputMode="tel"
            label={t('phone')}
            name="phone"
            type="tel"
          />
        </div>
      ) : (
        <FormTextField
          autoComplete="email"
          control={control}
          label={t('email')}
          name="email"
          type="email"
        />
      )}
      <PendingButton fullWidth icon={Comment} isPending={formState.isSubmitting} type="submit">
        {t('send')}
      </PendingButton>
    </Form>
  );
}

type CodeStepProps = {
  contact: CodeContact;
  onSignedIn: () => void;
  onBack: () => void;
  /** An account a code can't sign in, a team's: back to the password (decision 1034). */
  onUsePassword: () => void;
};

/** The six digits, which sign the person in, or up the first time. Sent on the sixth digit. */
function CodeStep({ contact, onSignedIn, onBack, onUsePassword }: CodeStepProps) {
  const t = useTranslations('auth.code');
  const { messages } = useAuthCalls();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [said, setSaid] = useState('');
  const [isPending, setIsPending] = useState(false);
  const [secondsLeft, restart] = useCountdown();

  async function verify(value: string) {
    if (value.length !== CODE_LENGTH || isPending) {
      return;
    }

    setIsPending(true);
    setError(null);

    try {
      const { error: failure } = await signInWithCode(contact, value);

      if (!failure) {
        onSignedIn();
        return;
      }

      if (failure.code === 'SIGN_IN_WITH_PASSWORD') {
        onUsePassword();
        return;
      }

      setError(authFailureMessage(failure, messages));
    } catch {
      setError(messages.unreachable);
    }

    setCode('');
    setIsPending(false);
  }

  async function resend() {
    setError(null);

    try {
      const { error: failure } = await sendSignInCode(contact);

      if (failure) {
        setError(authFailureMessage(failure, messages));
        return;
      }

      restart();
      setSaid(t('sent'));
    } catch {
      setError(messages.unreachable);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Announce message={said} />
      <Paragraph className="text-muted">
        {contact.kind === 'phone'
          ? t('codeLeadPhone', { phone: contact.phone })
          : t('codeLeadEmail', { email: contact.email })}
      </Paragraph>
      <CodeInput
        error={error}
        isDisabled={isPending}
        label={t('code')}
        value={code}
        onChange={setCode}
        onComplete={(value) => void verify(value)}
      />
      {error && <Problem message={error} />}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button size="sm" variant="tertiary" onPress={onBack}>
          <ArrowLeft aria-hidden />
          {t('back')}
        </Button>
        <Button
          isDisabled={secondsLeft > 0}
          size="sm"
          variant="secondary"
          onPress={() => void resend()}
        >
          {secondsLeft > 0 ? t('resendIn', { seconds: secondsLeft }) : t('resend')}
        </Button>
      </div>
    </div>
  );
}

export type CodeSignInProps = {
  onSignedIn: () => void;
  /** A team's account, which a code can't sign in: the password form, with why. */
  onUsePassword: (why: string) => void;
};

/**
 * Signing in, or up, by a code texted to a mobile or emailed to an address (ADR 0014, decision
 * 1123): what a family does, with no password to remember. A team's account, or one with two-step,
 * is sent back to its password, as decision 1034 holds it.
 */
export function CodeSignIn({ onSignedIn, onUsePassword }: CodeSignInProps) {
  const errors = useTranslations('auth.errors.byCode');
  const [contact, setContact] = useState<CodeContact | null>(null);

  return contact === null ? (
    <ContactStep onSent={setContact} />
  ) : (
    <CodeStep
      contact={contact}
      onBack={() => {
        setContact(null);
      }}
      onSignedIn={onSignedIn}
      onUsePassword={() => {
        onUsePassword(errors('SIGN_IN_WITH_PASSWORD'));
      }}
    />
  );
}
