'use client';

import { ArrowLeft, ArrowRight } from '@gravity-ui/icons';
import { Button, Paragraph, Spinner } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import type { LookupContactInput } from '@mela/contracts';
import { FieldsetUntilHydrated, Form, Problem } from '@mela/ui';
import { useLocale } from 'next-intl';
import { useRef, useState, type ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { inLanguage } from '../lib/field-messages';

import { CodeEntry, ResendCode } from './code-entry';
import {
  LookupContactFields,
  lookupContactFormSchema,
  newContactForm,
  toContactInput,
  type LookupContactFieldsProps,
  type LookupContactForm,
} from './lookup-contact';

const CONTACT_RESOLVER = zodResolver(lookupContactFormSchema);

export type SubmitProps = { isPending: boolean; label: string };

/** The step's one button, its whole width, with a spinner while it works. */
export function Submit({ isPending, label }: SubmitProps) {
  return (
    <Button fullWidth isPending={isPending} size="lg" type="submit">
      {({ isPending: pending }) => (
        <>
          {label}
          {pending ? <Spinner color="current" size="sm" /> : <ArrowRight aria-hidden />}
        </>
      )}
    </Button>
  );
}

/** Says why a call failed in the reader's words, or null once it went through. */
type Problemed = Promise<string | null>;

export type ContactFormProps = {
  labels: LookupContactFieldsProps['labels'] & {
    emailError: string;
    phoneError: string;
    sendEmail: string;
    sendPhone: string;
  };
  requestCode: (contact: LookupContactInput) => Problemed;
  onSent: (contact: LookupContactInput) => void;
  /** Below the button, such as a way out. */
  children?: ReactNode;
};

/**
 * An email or a mobile that is sent a code: signing in (decision 1034) and adding a contact to an
 * account (decision 1033) take the first step the same way.
 */
export function ContactForm({ labels, requestCode, onSent, children }: ContactFormProps) {
  const language = useLocale();
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState, clearErrors } = useForm<LookupContactForm>({
    resolver: inLanguage(CONTACT_RESOLVER, language, ({ field }) =>
      field === 'phone' ? labels.phoneError : labels.emailError,
    ),
    defaultValues: newContactForm(language),
  });
  const isByPhone = useWatch({ control, name: 'kind' }) === 'phone';

  async function send(values: LookupContactForm) {
    setError(null);

    const contact = toContactInput(values);
    const problem = await requestCode(contact);

    if (problem === null) {
      onSent(contact);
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
        <LookupContactFields
          control={control}
          labels={labels}
          onKindChange={() => {
            clearErrors();
            setError(null);
          }}
        />
        {error && <Problem message={error} />}
        <Submit
          isPending={formState.isSubmitting}
          label={isByPhone ? labels.sendPhone : labels.sendEmail}
        />
        {children}
      </FieldsetUntilHydrated>
    </Form>
  );
}

export type CodeFormProps = {
  contact: LookupContactInput;
  /** A texted code, or any code a number pad types, is digits (decision 455). */
  isTexted: boolean;
  labels: {
    /** Where the code went, in a sentence that names the contact. */
    lead: string;
    code: string;
    submit: string;
    backEmail: string;
    backPhone: string;
  };
  /** The code as typed, checked and sent: why it failed, or null once it worked. */
  verify: (code: string) => Problemed;
  requestCode: (contact: LookupContactInput) => Problemed;
  onBack: () => void;
};

/**
 * The code, in six slots that send it the moment the last is filled (decision 868), with a button
 * for one typed again after a refusal, and another code after thirty seconds.
 */
export function CodeForm({
  contact,
  isTexted,
  labels,
  verify,
  requestCode,
  onBack,
}: CodeFormProps) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  // A paste fills the slots and presses Enter in one go, so only the first of the two is sent.
  const isSending = useRef(false);
  const byPhone = 'phone' in contact;

  async function send(typed: string) {
    if (isSending.current) {
      return;
    }

    isSending.current = true;
    setIsVerifying(true);
    setError(null);

    const problem = await verify(typed);

    // Signed in, the form stays shut. Next.js keeps a route's state after it is left, so this
    // page can be shown again with its slots full, and a spent code sent again is refused as
    // expired, which reads as the sign-in having failed.
    if (problem === null) {
      return;
    }

    isSending.current = false;
    setIsVerifying(false);
    // Emptied, so the next code typed or pasted fills the slots from the first (decision 868).
    setCode('');
    setError(problem);
  }

  return (
    <Form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void send(code);
      }}
    >
      <Paragraph size="sm" className="text-muted">
        {labels.lead}
      </Paragraph>
      <CodeEntry
        error={error}
        isDisabled={isVerifying}
        isTexted={isTexted}
        label={labels.code}
        value={code}
        onChange={(typed) => {
          setCode(typed);
          setError(null);
        }}
        onComplete={(typed) => void send(typed)}
      />
      <Submit isPending={isVerifying} label={labels.submit} />
      <div className="flex flex-wrap items-start justify-between gap-2">
        <Button size="sm" variant="tertiary" onPress={onBack}>
          <ArrowLeft aria-hidden />
          {byPhone ? labels.backPhone : labels.backEmail}
        </Button>
        <ResendCode onResend={() => requestCode(contact)} />
      </div>
    </Form>
  );
}
