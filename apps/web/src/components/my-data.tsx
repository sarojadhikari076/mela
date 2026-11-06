'use client';

import { ArrowDownToLine, ArrowRight, Envelope } from '@gravity-ui/icons';
import { Button, Form, Spinner } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  attempt,
  buyerDataControllerExportFor,
  buyerDataControllerRequest,
} from '@ticketpulse/api-client';
import {
  buyerDataExportSchema,
  LOOKUP_CODE_LENGTH,
  type RequestBuyerData,
  requestBuyerDataSchema,
  type VerifyBuyerData,
  verifyBuyerDataSchema,
} from '@ticketpulse/contracts';
import { FormTextField, Problem, saveBlob } from '@ticketpulse/ui';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../lib/browser-api';

const UNREACHABLE = "We couldn't reach the server. Try again in a moment.";

export type EmailStepProps = { onSent: (email: string) => void };

function EmailStep({ onSent }: EmailStepProps) {
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<RequestBuyerData>({
    resolver: zodResolver(requestBuyerDataSchema),
    defaultValues: { email: '' },
  });

  async function send(body: RequestBuyerData) {
    setError(null);

    const result = await attempt(
      () => buyerDataControllerRequest({ client: browserApi, body }),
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
      <FormTextField
        autoComplete="email"
        control={control}
        description="The address you bought with, or reported something from."
        label="Email address"
        name="email"
        type="email"
      />
      {error && <Problem message={error} />}
      <Button fullWidth isPending={formState.isSubmitting} size="lg" type="submit">
        {({ isPending }) => (
          <>
            {isPending ? <Spinner color="current" size="sm" /> : <Envelope aria-hidden />}
            Email me a code
          </>
        )}
      </Button>
    </Form>
  );
}

export type CodeStepProps = { email: string };

function CodeStep({ email }: CodeStepProps) {
  const [error, setError] = useState<string | null>(null);
  const [isDone, setIsDone] = useState(false);
  const { control, handleSubmit, formState } = useForm<VerifyBuyerData>({
    resolver: zodResolver(verifyBuyerDataSchema),
    defaultValues: { email, code: '' },
  });

  async function download(body: VerifyBuyerData) {
    setError(null);

    const result = await attempt(
      () => buyerDataControllerExportFor({ client: browserApi, body }),
      UNREACHABLE,
    );

    if (!result.ok) {
      setError(result.message);
      return;
    }

    // Parsed before it is saved, so a changed contract fails here rather than in the file.
    const data = buyerDataExportSchema.parse(result.data);

    saveBlob(
      'my-ticketpulse-data.json',
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    );
    setIsDone(true);
  }

  return (
    <Form
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(download)(event)}
    >
      <p className="text-sm text-muted">
        We’ve emailed a code to <span className="font-medium text-foreground">{email}</span>, if we
        hold anything about that address. It works once.
      </p>
      <FormTextField
        autoComplete="one-time-code"
        control={control}
        description={`The ${String(LOOKUP_CODE_LENGTH)} characters in the email.`}
        label="Your code"
        name="code"
      />
      {error && <Problem message={error} />}
      {isDone && (
        <p className="text-sm text-success-soft-foreground">
          Downloaded. Ask again whenever you like.
        </p>
      )}
      <Button fullWidth isPending={formState.isSubmitting} size="lg" type="submit">
        {({ isPending }) => (
          <>
            {isPending ? <Spinner color="current" size="sm" /> : <ArrowDownToLine aria-hidden />}
            Download my data
          </>
        )}
      </Button>
    </Form>
  );
}

/**
 * The UK GDPR right of access, self-service (doc 09). A buyer has no account, so the address is
 * proved with an emailed code, as finding their tickets is. The file is built in the browser from
 * what the API answers, so nothing is stored anywhere to be forgotten about later.
 */
export function MyData() {
  const [email, setEmail] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Get a copy of your data</h1>
        <p className="text-sm text-muted">
          Everything we hold about you: your orders, the answers you gave when you bought, your
          tickets and anything you’ve reported. It arrives as a file you can keep.
        </p>
      </div>

      {email === null ? <EmailStep onSent={setEmail} /> : <CodeStep email={email} />}

      {email !== null && (
        <Button
          size="sm"
          variant="tertiary"
          onPress={() => {
            setEmail(null);
          }}
        >
          <ArrowRight aria-hidden />
          Use a different address
        </Button>
      )}
    </div>
  );
}
