'use client';

import { ArrowRight, Envelope } from '@gravity-ui/icons';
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
} from '@ticketpulse/api-client';
import {
  LOOKUP_CODE_LENGTH,
  ORDER_STATUS_LABELS,
  type RequestTicketLookup,
  requestTicketLookupSchema,
  type TicketLookupResult,
  ticketLookupResultSchema,
  type VerifyTicketLookup,
  verifyTicketLookupSchema,
} from '@ticketpulse/contracts';
import { formatLongDate, formatTime } from '@ticketpulse/i18n';
import { Problem } from '@ticketpulse/ui';
import Link from 'next/link';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { browserApi } from '../lib/browser-api';

const UNREACHABLE = "We couldn't reach the server. Try again in a moment.";

export type SubmitProps = { isPending: boolean; label: string };

function Submit({ isPending, label }: SubmitProps) {
  return (
    <Button fullWidth isPending={isPending} size="lg" type="submit">
      {({ isPending: pending }) => (
        <>
          {pending ? <Spinner color="current" size="sm" /> : <ArrowRight aria-hidden />}
          {label}
        </>
      )}
    </Button>
  );
}

export type EmailStepProps = { onSent: (email: string) => void };

function EmailStep({ onSent }: EmailStepProps) {
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<RequestTicketLookup>({
    resolver: zodResolver(requestTicketLookupSchema),
    defaultValues: { email: '' },
  });

  async function send(body: RequestTicketLookup) {
    setError(null);

    const result = await attempt(
      () => ticketLookupsControllerRequest({ client: browserApi, body }),
      UNREACHABLE,
    );

    if (result.ok) {
      onSent(body.email);
    } else {
      setError(result.message);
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
            <Label>Email</Label>
            <Input ref={field.ref} autoComplete="email" />
            <FieldError>{fieldState.error?.message}</FieldError>
          </TextField>
        )}
      />
      <Submit isPending={formState.isSubmitting} label="Email me a code" />
    </Form>
  );
}

export type CodeStepProps = {
  email: string;
  onFound: (result: TicketLookupResult) => void;
  onBack: () => void;
};

function CodeStep({ email, onFound, onBack }: CodeStepProps) {
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<VerifyTicketLookup>({
    resolver: zodResolver(verifyTicketLookupSchema),
    defaultValues: { email, code: '' },
  });

  async function verify(body: VerifyTicketLookup) {
    setError(null);

    const result = await attempt(
      () => ticketLookupsControllerVerify({ client: browserApi, body }),
      UNREACHABLE,
    );

    if (result.ok) {
      onFound(ticketLookupResultSchema.parse(result.data));
    } else {
      setError(result.message);
    }
  }

  return (
    <Form
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(verify)(event)}
    >
      <Paragraph size="sm" aria-live="polite" className="text-muted">
        If {email} has bought tickets, a code is on its way. It can take a minute, and it may be in
        spam.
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
            <Label>Code</Label>
            <Input
              ref={field.ref}
              autoCapitalize="characters"
              autoComplete="one-time-code"
              className="font-mono tracking-widest"
              maxLength={LOOKUP_CODE_LENGTH}
            />
            <FieldError>{fieldState.error?.message}</FieldError>
          </TextField>
        )}
      />
      <Submit isPending={formState.isSubmitting} label="Show my tickets" />
      <Button className="self-center" variant="ghost" onPress={onBack}>
        Use a different email, or ask for a new code
      </Button>
    </Form>
  );
}

function Orders({ orders }: TicketLookupResult) {
  return (
    <ul className="flex flex-col gap-3">
      {orders.map(({ code, status, eventName, startsAt, timezone: timeZone, token, ...place }) => (
        <li key={code}>
          {/* A plain link, because the token is in the fragment and stays out of any server log. */}
          <Link
            className="flex flex-col gap-0.5 rounded-xl border border-border bg-surface p-4 hover:bg-surface-secondary"
            href={`/orders/${code}#${token}`}
          >
            <span className="font-semibold">{eventName}</span>
            <span className="text-sm text-muted">
              {startsAt &&
                `${formatLongDate(startsAt, { timeZone })}, ${formatTime(startsAt, { timeZone })} · `}
              {place.venueName}, {place.city}
            </span>
            <span className="text-xs text-muted">
              {code}
              {status !== 'PAID' && ` · ${ORDER_STATUS_LABELS[status]}`}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Nothing is kept: a reload starts again, and the links only live on this page. */
export function FindTickets() {
  const [email, setEmail] = useState<string | null>(null);
  const [result, setResult] = useState<TicketLookupResult | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Heading level={1} className="flex items-center gap-2 text-2xl font-bold">
          <Envelope aria-hidden />
          {result ? 'Your orders' : 'Find your tickets'}
        </Heading>
        {!result && !email && (
          <Paragraph className="text-muted">
            Use the email you bought with. We’ll send a code, and you don’t need an account.
          </Paragraph>
        )}
      </div>
      {result ? (
        <Orders orders={result.orders} />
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
