'use client';

import { TrashBin } from '@gravity-ui/icons';
import { Checkbox, Form, Heading, Label, Paragraph } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { attempt, buyerDataControllerErase } from '@mela/api-client';
import {
  erasureResultSchema,
  lookupCodeSchema,
  type ErasureResult,
  type LookupContactInput,
} from '@mela/contracts';
import { Problem, PendingButton, FieldsetUntilHydrated } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../lib/browser-api';
import { inLanguage } from '../lib/field-messages';

import { CodeField, CodeSent } from './my-data-code';

/** One on the page: the erasure half is the only thing that renders it. */
const CONFIRM_ERROR_ID = 'erasure-confirm-error';

/** The box has to be ticked, and the message for not ticking it comes from the same resolver. */
const confirmErasureSchema = z.object({
  code: lookupCodeSchema,
  confirmed: z.literal(true, { error: 'Tick the box to confirm you want this' }),
});

const RESOLVER = zodResolver(confirmErasureSchema);

type ConfirmErasure = z.infer<typeof confirmErasureSchema>;

export type DeleteStepProps = { contact: LookupContactInput };

export function DeleteStep({ contact }: DeleteStepProps) {
  const t = useTranslations('myData');
  const language = useLocale();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<ErasureResult | null>(null);
  const { control, handleSubmit, formState } = useForm<ConfirmErasure>({
    resolver: inLanguage(RESOLVER, language, ({ field }) =>
      field === 'confirmed' ? t('confirmRequired') : t('errors.code'),
    ),
    defaultValues: { code: '', confirmed: false as true },
  });

  async function erase({ code }: ConfirmErasure) {
    setError(null);

    const result = await attempt(
      () => buyerDataControllerErase({ client: browserApi, body: { ...contact, code } }),
      t('unreachable'),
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
      <FieldsetUntilHydrated>
        <CodeSent contact={contact} />
        <CodeField control={control} isTexted={'phone' in contact} name="code" />
        <Controller
          control={control}
          name="confirmed"
          render={({ field, fieldState }) => (
            <div className="flex flex-col gap-1">
              {/*
              This box is the gate on an erasure that can't be undone, so the reason for a refused
              submit has to reach the box itself: a paragraph beside it leaves a screen reader
              with a ticked-looking control and no word about why nothing happened.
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
                  <Label>{t('understand')}</Label>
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
        <PendingButton
          icon={TrashBin}
          fullWidth
          isPending={formState.isSubmitting}
          size="lg"
          type="submit"
          variant="danger"
        >
          {t('delete')}
        </PendingButton>
      </FieldsetUntilHydrated>
    </Form>
  );
}

const ACCOUNT_NOTES = {
  removed: 'accountRemoved',
  kept: 'accountKept',
  none: null,
} as const satisfies Record<ErasureResult['account'], 'accountRemoved' | 'accountKept' | null>;

export type ErasedProps = { result: ErasureResult };

function Erased({ result }: ErasedProps) {
  const t = useTranslations('myData.erased');
  const note = ACCOUNT_NOTES[result.account];

  return (
    <div className="flex flex-col gap-3">
      <Heading level={2} className="text-lg font-semibold tracking-tight">
        {t('heading')}
      </Heading>
      <Paragraph size="sm" className="text-muted">
        {t('gone', {
          orders: t('orders', { count: result.orders }),
          tickets: t('tickets', { count: result.tickets }),
          reports: t('reports', { count: result.reports }),
        })}
      </Paragraph>
      <Paragraph size="sm" className="text-muted">
        {t('money')}
      </Paragraph>
      {note && (
        <Paragraph size="sm" className="text-muted">
          {t(note)}
        </Paragraph>
      )}
      <Paragraph size="sm" className="text-muted">
        {t('noEmail')}
      </Paragraph>
    </div>
  );
}
