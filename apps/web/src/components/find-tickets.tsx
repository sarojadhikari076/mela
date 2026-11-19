'use client';

import { ArrowLeft, ArrowRight } from '@gravity-ui/icons';
import { Button, Form, Heading, Paragraph, Spinner } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  attempt,
  ticketLookupsControllerRequest,
  ticketLookupsControllerVerify,
} from '@mela/api-client';
import {
  languageOf,
  lookupCodeSchema,
  type LookupContactInput,
  type TicketLookupResult,
  ticketLookupResultSchema,
} from '@mela/contracts';
import { Announce, EmptyState, Problem, useFocusOnChange, FieldsetUntilHydrated } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { browserApi } from '../lib/browser-api';
import { inLanguage } from '../lib/field-messages';
import { useProblemText } from '../lib/use-problem-text';

import { CodeEntry, ResendCode } from './code-entry';
import { Orders } from './found-orders';
import {
  contactShown,
  LookupContactFields,
  lookupContactFormSchema,
  newContactForm,
  toContactInput,
  type LookupContactForm,
} from './lookup-contact';
import { useSmsCountries } from './sms-countries';

const CONTACT_RESOLVER = zodResolver(lookupContactFormSchema);

export type SubmitProps = { isPending: boolean; label: string };

function Submit({ isPending, label }: SubmitProps) {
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

/** Asks for a code for the contact, and says what went wrong, or null once one is on its way. */
function useRequestCode() {
  const t = useTranslations('tickets.find');
  const language = useLocale();
  const problemText = useProblemText();

  return async (contact: LookupContactInput): Promise<string | null> => {
    const result = await attempt(
      () =>
        ticketLookupsControllerRequest({
          client: browserApi,
          body: { ...contact, language: languageOf(language) },
        }),
      t('unreachable'),
    );

    return result.ok ? null : problemText(result);
  };
}

export type ContactStepProps = { onSent: (contact: LookupContactInput) => void };

/** An email or a mobile, which gets the code (decision 455). */
function ContactStep({ onSent }: ContactStepProps) {
  const t = useTranslations('tickets.find');
  const language = useLocale();
  const requestCode = useRequestCode();
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState, clearErrors } = useForm<LookupContactForm>({
    resolver: inLanguage(CONTACT_RESOLVER, language, ({ field }) =>
      field === 'phone' ? t('phoneError') : t('emailError'),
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
          labels={{
            switch: t('how'),
            byEmail: t('byEmail'),
            byPhone: t('byPhone'),
            email: t('email'),
            phone: t('phone'),
            phoneHint: t('phoneHint'),
            country: t('country'),
          }}
          onKindChange={() => {
            clearErrors();
            setError(null);
          }}
        />
        {error && <Problem message={error} />}
        <Submit
          isPending={formState.isSubmitting}
          label={isByPhone ? t('sendCodeSms') : t('sendCode')}
        />
      </FieldsetUntilHydrated>
    </Form>
  );
}

export type CodeStepProps = {
  contact: LookupContactInput;
  onFound: (result: TicketLookupResult) => void;
  onBack: () => void;
};

/**
 * The code, in six slots that send it the moment the last is filled (decision 868), with a
 * button for a code typed again after a refusal, and another code after thirty seconds.
 */
function CodeStep({ contact, onFound, onBack }: CodeStepProps) {
  const t = useTranslations('tickets.find');
  const problemText = useProblemText();
  const requestCode = useRequestCode();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  // A paste fills the slots and presses Enter in one go, so only the first of the two is sent.
  const isSending = useRef(false);
  const byPhone = 'phone' in contact;

  async function verify(typed: string) {
    const parsed = lookupCodeSchema.safeParse(typed);

    if (!parsed.success) {
      setError(t('codeError'));
      return;
    }

    if (isSending.current) {
      return;
    }

    isSending.current = true;
    setIsVerifying(true);
    setError(null);

    const result = await attempt(
      () =>
        ticketLookupsControllerVerify({
          client: browserApi,
          body: { ...contact, code: parsed.data },
        }),
      t('unreachable'),
    );

    isSending.current = false;
    setIsVerifying(false);

    if (result.ok) {
      onFound(ticketLookupResultSchema.parse(result.data));
    } else {
      // Emptied, so the next code typed or pasted fills the slots from the first (decision 868).
      setCode('');
      setError(problemText(result));
    }
  }

  return (
    <Form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void verify(code);
      }}
    >
      {/* Said out loud by the one live region in `FindTickets`, which outlives this step. */}
      <Paragraph size="sm" className="text-muted">
        {byPhone
          ? t('codeSentSms', { phone: contactShown(contact) })
          : t('codeSent', { email: contactShown(contact) })}
      </Paragraph>
      <CodeEntry
        error={error}
        isDisabled={isVerifying}
        isTexted={byPhone}
        label={t('code')}
        value={code}
        onChange={(typed) => {
          setCode(typed);
          setError(null);
        }}
        onComplete={(typed) => void verify(typed)}
      />
      <Submit isPending={isVerifying} label={t('showTickets')} />
      <div className="flex flex-wrap items-start justify-between gap-2">
        <Button size="sm" variant="tertiary" onPress={onBack}>
          <ArrowLeft aria-hidden />
          {byPhone ? t('backPhone') : t('backEmail')}
        </Button>
        <ResendCode onResend={() => requestCode(contact)} />
      </div>
    </Form>
  );
}

export type NoneFoundProps = { byPhone: boolean; onAgain: () => void };

/** A code that opened nothing: what to check, and the way back to try another. */
function NoneFound({ byPhone, onAgain }: NoneFoundProps) {
  const t = useTranslations('tickets.find');

  return (
    <EmptyState
      action={
        <Button variant="secondary" onPress={onAgain}>
          <ArrowLeft aria-hidden />
          {t('tryAnother')}
        </Button>
      }
      size="lg"
      title={byPhone ? t('noneTitlePhone') : t('noneTitle')}
    >
      {byPhone ? t('noneBodyPhone') : t('noneBody')}
    </EmptyState>
  );
}

type Step = 'contact' | 'code' | 'orders' | 'none';

/** What each step just did, which the heading above it doesn't say, by its message's key. */
const SAID = {
  contact: null,
  code: 'saidCode',
  orders: 'saidOrders',
  none: 'saidNone',
} as const satisfies Record<Step, string | null>;

/** What the step just did, said out loud, or nothing at the first step. */
function saidAt(step: Step, t: (key: NonNullable<(typeof SAID)[Step]>) => string): string {
  const key = SAID[step];

  return key === null ? '' : t(key);
}

/** Nothing is kept: a reload starts again, and the links only live on this page. */
export function FindTickets() {
  const t = useTranslations('tickets.find');
  const canText = useSmsCountries().length > 0;
  const [contact, setContact] = useState<LookupContactInput | null>(null);
  const [result, setResult] = useState<TicketLookupResult | null>(null);
  const hasOrders = result !== null && result.orders.length > 0;
  const step: Step = result ? (hasOrders ? 'orders' : 'none') : contact ? 'code' : 'contact';
  // The page swaps the whole of itself, so a step change starts the reader at the new heading.
  const heading = useFocusOnChange(step);

  return (
    <div className="flex flex-col gap-6">
      {/* Outside the steps, so it is already on the page when the words it carries arrive. */}
      <Announce message={saidAt(step, t)} />
      <div className="flex flex-col gap-1">
        <Heading ref={heading} level={1} className="text-2xl font-bold" tabIndex={-1}>
          {hasOrders ? t('yourOrders') : t('title')}
        </Heading>
        {step === 'contact' && (
          <Paragraph className="text-muted">{canText ? t('introSms') : t('intro')}</Paragraph>
        )}
      </div>
      {result ? (
        hasOrders ? (
          <Orders orders={result.orders} />
        ) : (
          <NoneFound
            byPhone={contact !== null && 'phone' in contact}
            onAgain={() => {
              setResult(null);
              setContact(null);
            }}
          />
        )
      ) : contact ? (
        <CodeStep
          contact={contact}
          onBack={() => {
            setContact(null);
          }}
          onFound={setResult}
        />
      ) : (
        <ContactStep onSent={setContact} />
      )}
    </div>
  );
}
