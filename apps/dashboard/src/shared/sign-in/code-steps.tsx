'use client';

import { ArrowLeft, Comment, Envelope } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { authFailureMessage, phoneSchema, type SmsCountry } from '@mela/contracts';
import { Announce, Form, FormTextField, PendingButton, Problem, Segmented } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import {
  sendSignInCode,
  signInWithCode,
  type CodeContact,
  type SignedIn,
} from '../../lib/browser/code-sign-in';
import { useAuthCalls } from '../../lib/browser/use-auth-calls';
import { CodeInput } from '../forms/code-input';
import { FormSelectField } from '../forms/form-select-field';
import { useSmsCountryOptions } from '../forms/sms-countries';

/** As long as the API's own limit allows three a minute, with room to read the text. */
const RESEND_WAIT_SECONDS = 30;
const CODE_LENGTH = 6;

type ContactValues = { kind: 'email' | 'phone'; country: SmsCountry; phone: string; email: string };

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

/** The form's values from where the last code went, or empty, an address first. */
function valuesFrom(start: CodeContact | null): ContactValues {
  if (start?.kind === 'phone') {
    return { kind: 'phone', country: start.country, phone: start.phone, email: '' };
  }

  return { kind: 'email', country: 'NP', phone: '', email: start?.email ?? '' };
}

/** Where to send the code, or which field is wrong: a mobile Mela texts, or an address. */
function contactFrom(values: ContactValues): CodeContact | 'phone' | 'email' {
  if (values.kind === 'phone') {
    const phone = values.phone.replace(/\s/g, '');

    return phoneSchema.safeParse(phone).success
      ? { kind: 'phone', phone, country: values.country }
      : 'phone';
  }

  const email = values.email.trim();

  return z.email().safeParse(email).success ? { kind: 'email', email } : 'email';
}

export type ContactStepProps = {
  /** Where the last code went, so "Use another" comes back to it, or an invitation's address. */
  start?: CodeContact | null;
  /** Said above the fields, such as an emailed link that had run out. */
  problem?: string | null;
  onSent: (contact: CodeContact) => void;
};

/**
 * An address or a mobile, which gets the code (ADR 0015): the same for signing in and up, since a
 * new one makes the account. An address first, since a business is run from one; a mobile in the
 * seven countries Mela texts, Nepal first.
 */
export function ContactStep({ start = null, problem: given = null, onSent }: ContactStepProps) {
  const t = useTranslations('auth.code');
  const { messages } = useAuthCalls();
  const countries = useSmsCountryOptions();
  const [problem, setProblem] = useState<string | null>(given);
  const { control, handleSubmit, setError, setValue, formState } = useForm<ContactValues>({
    defaultValues: valuesFrom(start),
  });
  const kind = useWatch({ control, name: 'kind' });

  async function send(values: ContactValues) {
    setProblem(null);

    const contact = contactFrom(values);

    if (contact === 'phone' || contact === 'email') {
      setError(contact, { message: t(contact === 'phone' ? 'phoneError' : 'emailError') });
      return;
    }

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
          { id: 'email', label: t('byEmail') },
          { id: 'phone', label: t('byPhone') },
        ]}
        value={kind}
        onChange={(next) => {
          setValue('kind', next === 'phone' ? 'phone' : 'email');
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
      <PendingButton
        fullWidth
        icon={kind === 'phone' ? Comment : Envelope}
        isPending={formState.isSubmitting}
        type="submit"
      >
        {t('send')}
      </PendingButton>
    </Form>
  );
}

export type CodeStepProps = {
  contact: CodeContact;
  onSignedIn: (signedIn: SignedIn) => void;
  onBack: () => void;
};

/** The six digits, which sign the person in, or up the first time. Sent on the sixth digit. */
export function CodeStep({ contact, onSignedIn, onBack }: CodeStepProps) {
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
      const signedIn = await signInWithCode(contact, value);

      if (!signedIn.error) {
        onSignedIn(signedIn);
        return;
      }

      setError(authFailureMessage(signedIn.error, messages));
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
      <CodeInput
        error={error}
        isDisabled={isPending}
        label={t('code')}
        value={code}
        onChange={setCode}
        onComplete={(value) => void verify(value)}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button isDisabled={isPending} size="sm" variant="tertiary" onPress={onBack}>
          <ArrowLeft aria-hidden />
          {contact.kind === 'phone' ? t('otherPhone') : t('otherEmail')}
        </Button>
        <Button
          isDisabled={secondsLeft > 0 || isPending}
          size="sm"
          variant="tertiary"
          onPress={() => void resend()}
        >
          {secondsLeft > 0 ? t('resendIn', { seconds: secondsLeft }) : t('resend')}
        </Button>
      </div>
    </div>
  );
}
