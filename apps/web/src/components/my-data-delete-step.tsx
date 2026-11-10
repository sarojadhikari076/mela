'use client';

import { TrashBin } from '@gravity-ui/icons';
import { Button, Checkbox, Form, Heading, Label, Paragraph, Spinner } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, buyerDataControllerErase } from '@mela/api-client';
import { erasureResultSchema, type ErasureResult, verifyBuyerDataSchema } from '@mela/contracts';
import { Problem } from '@mela/ui';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../lib/browser-api';

import { CodeField, CodeSent, UNREACHABLE } from './my-data-code';

/** One on the page: the erasure half is the only thing that renders it. */
const CONFIRM_ERROR_ID = 'erasure-confirm-error';

/** The box has to be ticked, and the message for not ticking it comes from the same resolver. */
const confirmErasureSchema = verifyBuyerDataSchema.extend({
  confirmed: z.literal(true, { error: 'Tick the box to confirm you want this' }),
});

type ConfirmErasure = z.infer<typeof confirmErasureSchema>;

export type DeleteStepProps = { email: string };

export function DeleteStep({ email }: DeleteStepProps) {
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
