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
  type RequestTicketLookup,
  requestTicketLookupSchema,
  type TicketLookupResult,
  ticketLookupResultSchema,
  type VerifyTicketLookup,
  verifyTicketLookupSchema,
} from '@mela/contracts';
import { Announce, EmptyState, Problem, useFocusOnChange } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { browserApi } from '../lib/browser-api';
import { useProblemText } from '../lib/use-problem-text';

import { Orders } from './found-orders';

/** The schema's messages are English, so a Nepali page says its own (decision 440). */
function useFieldError(
  key: 'emailError' | 'codeError',
): (message: string | undefined) => string | undefined {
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

export type EmailStepProps = { onSent: (email: string) => void };

function EmailStep({ onSent }: EmailStepProps) {
  const t = useTranslations('tickets.find');
  const language = useLocale();
  const problemText = useProblemText();
  const emailError = useFieldError('emailError');
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<RequestTicketLookup>({
    resolver: zodResolver(requestTicketLookupSchema),
    defaultValues: { email: '' },
  });

  async function send(body: RequestTicketLookup) {
    setError(null);

    const result = await attempt(
      () => ticketLookupsControllerRequest({ client: browserApi, body: { ...body, language } }),
      t('unreachable'),
    );

    if (result.ok) {
      onSent(body.email);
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
      {error && <Problem message={error} />}
      <Controller
        control={control}
        name="email"
        render={({ field, fieldState }) => (
          <TextField
            fullWidth
            isInvalid={fieldState.invalid}
            isRequired
            name={field.name}
            type="email"
            validationBehavior="aria"
            value={field.value}
            onBlur={field.onBlur}
            onChange={field.onChange}
          >
            <Label>{t('email')}</Label>
            <Input ref={field.ref} autoComplete="email" />
            <FieldError>{emailError(fieldState.error?.message)}</FieldError>
          </TextField>
        )}
      />
      <Submit isPending={formState.isSubmitting} label={t('sendCode')} />
    </Form>
  );
}

export type CodeStepProps = {
  email: string;
  onFound: (result: TicketLookupResult) => void;
  onBack: () => void;
};

function CodeStep({ email, onFound, onBack }: CodeStepProps) {
  const t = useTranslations('tickets.find');
  const problemText = useProblemText();
  const codeError = useFieldError('codeError');
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<VerifyTicketLookup>({
    resolver: zodResolver(verifyTicketLookupSchema),
    defaultValues: { email, code: '' },
  });

  async function verify(body: VerifyTicketLookup) {
    setError(null);

    const result = await attempt(
      () => ticketLookupsControllerVerify({ client: browserApi, body }),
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
      {/* Said out loud by the one live region in `FindTickets`, which outlives this step. */}
      <Paragraph size="sm" className="text-muted">
        {t('codeSent', { email })}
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
    </Form>
  );
}

type Step = 'email' | 'code' | 'orders' | 'none';

/** What each step just did, which the heading above it doesn't say, by its message's key. */
const SAID = {
  email: null,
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
  const [email, setEmail] = useState<string | null>(null);
  const [result, setResult] = useState<TicketLookupResult | null>(null);
  const hasOrders = result !== null && result.orders.length > 0;
  const step: Step = result ? (hasOrders ? 'orders' : 'none') : email ? 'code' : 'email';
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
        {!result && !email && <Paragraph className="text-muted">{t('intro')}</Paragraph>}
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
                  setEmail(null);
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
            {t('noneBody', { email: email ?? '' })}
          </EmptyState>
        )
      ) : email ? (
        <CodeStep
          email={email}
          onBack={() => {
            setEmail(null);
          }}
          onFound={setResult}
        />
      ) : (
        <EmailStep onSent={setEmail} />
      )}
    </div>
  );
}
