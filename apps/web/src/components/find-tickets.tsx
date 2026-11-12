'use client';

import { ArrowLeft, ArrowRight, Envelope } from '@gravity-ui/icons';
import {
  Button,
  FieldError,
  Form,
  Heading,
  Input,
  Label,
  Paragraph,
  Spinner,
  TextField,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  attempt,
  ticketLookupsControllerRequest,
  ticketLookupsControllerVerify,
} from '@mela/api-client';
import {
  LOOKUP_CODE_LENGTH,
  lookupCodeSchema,
  type LookupContactInput,
  type TicketLookupResult,
  ticketLookupResultSchema,
} from '@mela/contracts';
import { Announce, EmptyState, Problem, useFocusOnChange, FieldsetUntilHydrated } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../lib/browser-api';
import { inLanguage } from '../lib/field-messages';
import { useProblemText } from '../lib/use-problem-text';

import { Orders } from './found-orders';
import {
  contactShown,
  LookupContactFields,
  lookupContactFormSchema,
  newContactForm,
  toContactInput,
  type LookupContactForm,
} from './lookup-contact';

const CONTACT_RESOLVER = zodResolver(lookupContactFormSchema);
const codeFormSchema = z.object({ code: lookupCodeSchema });

type CodeForm = z.infer<typeof codeFormSchema>;

/** The schema's messages are English, so a Nepali page says its own (decision 440). */
function useFieldError(key: 'codeError'): (message: string | undefined) => string | undefined {
  const t = useTranslations('tickets.find');
  const locale = useLocale();

  return (message) => (message !== undefined && locale !== 'en' ? t(key) : message);
}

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

export type ContactStepProps = { onSent: (contact: LookupContactInput) => void };

/** An email or a mobile, which gets the code (decision 455). */
function ContactStep({ onSent }: ContactStepProps) {
  const t = useTranslations('tickets.find');
  const language = useLocale();
  const problemText = useProblemText();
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
    const result = await attempt(
      () =>
        ticketLookupsControllerRequest({
          client: browserApi,
          body: { ...contact, language: language === 'ne' ? 'ne' : 'en' },
        }),
      t('unreachable'),
    );

    if (result.ok) {
      onSent(contact);
    } else {
      setError(problemText(result));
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

function CodeStep({ contact, onFound, onBack }: CodeStepProps) {
  const t = useTranslations('tickets.find');
  const problemText = useProblemText();
  const codeError = useFieldError('codeError');
  const [error, setError] = useState<string | null>(null);
  const byPhone = 'phone' in contact;
  const { control, handleSubmit, formState } = useForm<CodeForm>({
    resolver: zodResolver(codeFormSchema),
    defaultValues: { code: '' },
  });

  async function verify({ code }: CodeForm) {
    setError(null);

    const result = await attempt(
      () => ticketLookupsControllerVerify({ client: browserApi, body: { ...contact, code } }),
      t('unreachable'),
    );

    if (result.ok) {
      onFound(ticketLookupResultSchema.parse(result.data));
    } else {
      setError(problemText(result));
    }
  }

  return (
    <Form
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(verify)(event)}
    >
      <FieldsetUntilHydrated>
        {/* Said out loud by the one live region in `FindTickets`, which outlives this step. */}
        <Paragraph size="sm" className="text-muted">
          {byPhone
            ? t('codeSentSms', { phone: contactShown(contact) })
            : t('codeSent', { email: contactShown(contact) })}
        </Paragraph>
        {error && <Problem message={error} />}
        <Controller
          control={control}
          name="code"
          render={({ field, fieldState }) => (
            <TextField
              fullWidth
              isInvalid={fieldState.invalid}
              isRequired
              name={field.name}
              validationBehavior="aria"
              value={field.value}
              onBlur={field.onBlur}
              onChange={field.onChange}
            >
              <Label>{t('code')}</Label>
              <Input
                ref={field.ref}
                autoCapitalize="characters"
                autoComplete="one-time-code"
                className="font-mono tracking-widest"
                inputMode={byPhone ? 'numeric' : 'text'}
                maxLength={LOOKUP_CODE_LENGTH}
              />
              <FieldError>{codeError(fieldState.error?.message)}</FieldError>
            </TextField>
          )}
        />
        <Submit isPending={formState.isSubmitting} label={t('showTickets')} />
        <Button className="self-center" variant="ghost" onPress={onBack}>
          {t('back')}
        </Button>
      </FieldsetUntilHydrated>
    </Form>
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
        <Heading
          ref={heading}
          level={1}
          className="flex items-center gap-2 text-2xl font-bold"
          tabIndex={-1}
        >
          <Envelope aria-hidden />
          {hasOrders ? t('yourOrders') : t('title')}
        </Heading>
        {!result && !contact && <Paragraph className="text-muted">{t('intro')}</Paragraph>}
      </div>
      {result ? (
        hasOrders ? (
          <Orders orders={result.orders} />
        ) : (
          <EmptyState
            action={
              <Button
                variant="secondary"
                onPress={() => {
                  setResult(null);
                  setContact(null);
                }}
              >
                <ArrowLeft aria-hidden />
                {t('tryAnother')}
              </Button>
            }
            icon={Envelope}
            size="lg"
            title={t('noneTitle')}
          >
            {t('noneBody', { contact: contact ? contactShown(contact) : '' })}
          </EmptyState>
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
