'use client';

import { ArrowDownToLine, ArrowLeft, Envelope, TrashBin } from '@gravity-ui/icons';
import { Button, Checkbox, Form, Heading, Label, Paragraph, Spinner, Tabs } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  attempt,
  buyerDataControllerErase,
  buyerDataControllerExportFor,
  buyerDataControllerRequest,
} from '@mela/api-client';
import {
  buyerDataExportSchema,
  type BuyerDataPurpose,
  erasureResultSchema,
  type ErasureResult,
  LOOKUP_CODE_LENGTH,
  type RequestBuyerData,
  type RequestBuyerDataInput,
  requestBuyerDataSchema,
  type VerifyBuyerData,
  verifyBuyerDataSchema,
} from '@mela/contracts';
import { Announce, FormTextField, Problem, saveBlob } from '@mela/ui';
import { type ReactNode, useState } from 'react';
import { Controller, type Control, type FieldValues, type Path, useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../lib/browser-api';

const UNREACHABLE = "We couldn't reach the server. Try again in a moment.";
const DOWNLOADED = 'Downloaded. Ask again whenever you like.';
/** One on the page: the erasure half is the only thing that renders it. */
const CONFIRM_ERROR_ID = 'erasure-confirm-error';

export type EmailStepProps = {
  purpose: BuyerDataPurpose;
  submitLabel: string;
  onSent: (email: string) => void;
};

function EmailStep({ purpose, submitLabel, onSent }: EmailStepProps) {
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<
    RequestBuyerDataInput,
    unknown,
    RequestBuyerData
  >({
    resolver: zodResolver(requestBuyerDataSchema),
    defaultValues: { email: '', purpose },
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
            {submitLabel}
          </>
        )}
      </Button>
    </Form>
  );
}

export type CodeSentProps = { email: string };

/** Said once, above whichever code field is on screen. */
function CodeSent({ email }: CodeSentProps) {
  return (
    <Paragraph size="sm" className="text-muted">
      We’ve emailed a code to <span className="font-medium text-foreground">{email}</span>, if we
      hold anything about that address. It works once.
    </Paragraph>
  );
}

export type CodeFieldProps<Values extends FieldValues> = {
  control: Control<Values>;
  name: Path<Values>;
};

/** The same field for both halves, which hold the code in forms of different shapes. */
function CodeField<Values extends FieldValues>({ control, name }: CodeFieldProps<Values>) {
  return (
    <FormTextField
      autoComplete="one-time-code"
      control={control}
      description={`The ${String(LOOKUP_CODE_LENGTH)} characters in the email.`}
      label="Your code"
      name={name}
    />
  );
}

export type DownloadStepProps = { email: string };

function DownloadStep({ email }: DownloadStepProps) {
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
      'my-mela-data.json',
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
      <CodeSent email={email} />
      <CodeField control={control} name="code" />
      {error && <Problem message={error} />}
      {/* A file saving is the one thing on this page with nothing on screen to show it. */}
      <Announce message={isDone ? DOWNLOADED : ''} />
      {isDone && (
        <Paragraph size="sm" className="text-success-soft-foreground">
          {DOWNLOADED}
        </Paragraph>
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

/** The box has to be ticked, and the message for not ticking it comes from the same resolver. */
const confirmErasureSchema = verifyBuyerDataSchema.extend({
  confirmed: z.literal(true, { error: 'Tick the box to confirm you want this' }),
});

type ConfirmErasure = z.infer<typeof confirmErasureSchema>;

export type DeleteStepProps = { email: string };

function DeleteStep({ email }: DeleteStepProps) {
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<ErasureResult | null>(null);
  const { control, handleSubmit, formState } = useForm<ConfirmErasure>({
    resolver: zodResolver(confirmErasureSchema),
    defaultValues: { email, code: '', confirmed: false as true },
  });

  async function erase({ confirmed: _confirmed, ...body }: ConfirmErasure) {
    setError(null);

    const result = await attempt(
      () => buyerDataControllerErase({ client: browserApi, body }),
      UNREACHABLE,
    );

    if (!result.ok) {
      setError(result.message);
      return;
    }

    setDone(erasureResultSchema.parse(result.data));
  }

  if (done) {
    return <Erased result={done} />;
  }

  return (
    <Form
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(erase)(event)}
    >
      <CodeSent email={email} />
      <CodeField control={control} name="code" />
      <Controller
        control={control}
        name="confirmed"
        render={({ field, fieldState }) => (
          <div className="flex flex-col gap-1">
            {/*
              This box is the gate on an erasure that can't be undone, so the reason for a refused
              submit has to reach the box itself: a paragraph beside it left a screen reader with
              a ticked-looking control and no word about why nothing happened.
            */}
            <Checkbox
              aria-describedby={fieldState.error ? CONFIRM_ERROR_ID : undefined}
              // React Aria's own ref to the input, which is what the resolver's focus needs.
              inputRef={field.ref}
              isInvalid={fieldState.invalid}
              isSelected={field.value}
              validationBehavior="aria"
              onBlur={field.onBlur}
              onChange={field.onChange}
            >
              <Checkbox.Content>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Label>I understand this can’t be undone.</Label>
              </Checkbox.Content>
            </Checkbox>
            {/* Not FieldError, which only shows inside a form field (see `code-input.tsx`). */}
            {fieldState.error && (
              <Paragraph
                size="sm"
                className="text-danger-soft-foreground"
                id={CONFIRM_ERROR_ID}
                role="alert"
              >
                {fieldState.error.message}
              </Paragraph>
            )}
          </div>
        )}
      />
      {error && <Problem message={error} />}
      <Button fullWidth isPending={formState.isSubmitting} size="lg" type="submit" variant="danger">
        {({ isPending }) => (
          <>
            {isPending ? <Spinner color="current" size="sm" /> : <TrashBin aria-hidden />}
            Delete my data
          </>
        )}
      </Button>
    </Form>
  );
}

const ACCOUNT_NOTE: Record<ErasureResult['account'], string | null> = {
  removed: 'Your sign-in account has gone too.',
  kept: 'Your sign-in account is still here, because it belongs to an organiser’s team. Leave the organisation first, then ask again.',
  none: null,
};

function count(many: number, one: string, more: string): string {
  return `${String(many)} ${many === 1 ? one : more}`;
}

export type ErasedProps = { result: ErasureResult };

function Erased({ result }: ErasedProps) {
  const note = ACCOUNT_NOTE[result.account];

  return (
    <div className="flex flex-col gap-3">
      <Heading level={2} className="text-lg font-semibold tracking-tight">
        You’ve been erased
      </Heading>
      <Paragraph size="sm" className="text-muted">
        Your name, address, phone number and the answers you gave are gone from{' '}
        {count(result.orders, 'order', 'orders')}, {count(result.tickets, 'ticket', 'tickets')} and{' '}
        {count(result.reports, 'report', 'reports')}.
      </Paragraph>
      <Paragraph size="sm" className="text-muted">
        What stays is the money: each order keeps its reference, its total and the payment behind
        it, with nobody attached to it. We have to keep that.
      </Paragraph>
      {note && (
        <Paragraph size="sm" className="text-muted">
          {note}
        </Paragraph>
      )}
      <Paragraph size="sm" className="text-muted">
        Nothing is emailed to you about this, because we no longer have your address.
      </Paragraph>
    </div>
  );
}

export type FlowProps = {
  purpose: BuyerDataPurpose;
  submitLabel: string;
  children: ReactNode;
};

/** Both halves are the same two steps: prove the address, then spend the code on one thing. */
function Flow({ purpose, submitLabel, children }: FlowProps) {
  const [email, setEmail] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-6">
      {children}
      {email === null ? (
        <EmailStep purpose={purpose} submitLabel={submitLabel} onSent={setEmail} />
      ) : (
        <>
          {purpose === 'access' ? <DownloadStep email={email} /> : <DeleteStep email={email} />}
          <Button
            size="sm"
            variant="tertiary"
            onPress={() => {
              setEmail(null);
            }}
          >
            <ArrowLeft aria-hidden />
            Use a different address
          </Button>
        </>
      )}
    </div>
  );
}

/**
 * Both buyer rights from doc 09, self-service. A buyer has no account, so the address is proved
 * with an emailed code, as finding their tickets is — and the two codes are different codes, so
 * one asked for to download a file can never be spent on the half that cannot be undone.
 *
 * The export file is built in the browser from what the API answers, so nothing is stored
 * anywhere to be forgotten about later.
 */
export function MyData() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Heading level={1} className="text-2xl font-semibold tracking-tight">
          Your data
        </Heading>
        <Paragraph size="sm" className="text-muted">
          Everything we hold about you: your orders, the answers you gave when you bought, your
          tickets and anything you’ve reported. Take a copy of it, or have it deleted.
        </Paragraph>
      </div>

      <Tabs className="w-full" defaultSelectedKey="access">
        <Tabs.ListContainer className="w-fit max-w-full">
          <Tabs.List aria-label="What would you like to do?">
            <Tabs.Tab className="gap-1.5 whitespace-nowrap" id="access">
              <ArrowDownToLine aria-hidden />
              Get a copy
              <Tabs.Indicator />
            </Tabs.Tab>
            <Tabs.Tab className="gap-1.5 whitespace-nowrap" id="erasure">
              <TrashBin aria-hidden />
              Delete it
              <Tabs.Indicator />
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.ListContainer>

        <Tabs.Panel className="px-0 pt-4" id="access">
          <Flow purpose="access" submitLabel="Email me a code">
            <Paragraph size="sm" className="text-muted">
              It arrives as a file you can keep. We’ll email a code first, to check the address is
              yours.
            </Paragraph>
          </Flow>
        </Tabs.Panel>

        <Tabs.Panel className="px-0 pt-4" id="erasure">
          <Flow purpose="erasure" submitLabel="Email me a code">
            <div className="flex flex-col gap-2">
              <Paragraph size="sm" className="text-muted">
                We’ll delete your name, address, phone number, the answers you gave at checkout and
                the name on each of your tickets. This can’t be undone.
              </Paragraph>
              <Paragraph size="sm" className="text-muted">
                Your orders stay, with nobody attached to them: we have to keep what we were paid
                and when. Your tickets keep working, without a name on them.
              </Paragraph>
            </div>
          </Flow>
        </Tabs.Panel>
      </Tabs>
    </div>
  );
}
