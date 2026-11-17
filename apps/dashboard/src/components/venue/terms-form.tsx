'use client';

import { FloppyDisk } from '@gravity-ui/icons';
import { Form, Paragraph, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { priceCardControllerSetTerms } from '@mela/api-client';
import type { BookingTerms } from '@mela/contracts';
import { FormTextField, PendingButton, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { FormSection } from '../../shared/forms/form-section';
import { useVenueCall } from '../../shared/forms/venue-sheet';

import { CancellationRules } from './cancellation-rules';
import {
  STARTING_TERMS,
  termsFormSchema,
  toBody,
  toValues,
  type TermsValues,
} from './terms-values';

/** The four numbers every booking is held to, each with the line that says what it counts. */
const MONEY_FIELDS = [
  { name: 'advance', label: 'advance', hint: 'advanceHint', inputMode: 'decimal' },
  { name: 'balanceDueDays', label: 'balanceDueDays', hint: 'balanceHint', inputMode: 'numeric' },
  { name: 'holdDays', label: 'holdDaysLabel', hint: 'holdHint', inputMode: 'numeric' },
  {
    name: 'guaranteeDays',
    label: 'guaranteeDaysLabel',
    hint: 'guaranteeHint',
    inputMode: 'numeric',
  },
] as const;

export type TermsFormProps = {
  organizationId: string;
  terms: BookingTerms | null;
  canEdit: boolean;
};

/**
 * A venue's booking terms, which every booking will copy (doc 22): the advance that confirms it,
 * when the balance and the final plate count are due, how long a tentative hold lasts, and what is
 * kept on a cancellation, from the furthest rule in. Unsaved terms start from suggestions, said so
 * on the page, so a palace edits rather than starts from nothing.
 */
export function TermsForm({ organizationId, terms, canEdit }: TermsFormProps) {
  const t = useTranslations('venue.terms');
  const call = useVenueCall();
  const [problem, setProblem] = useState<string | null>(null);
  const form = useForm<TermsValues>({
    resolver: zodResolver(termsFormSchema(t)),
    defaultValues: terms ? toValues(terms) : STARTING_TERMS,
    mode: 'onTouched',
  });
  // A rule across the rows lands on the list itself, which the resolver reports as its message.
  const tiersError =
    form.formState.errors.cancellation?.root?.message ??
    form.formState.errors.cancellation?.message;

  async function save(values: TermsValues) {
    setProblem(null);

    const failure = await call(() =>
      priceCardControllerSetTerms({
        client: browserApi,
        path: { orgId: organizationId },
        body: toBody(values),
      }),
    );

    if (failure) {
      setProblem(failure);
      return;
    }

    form.reset(values);
    toast.success(t('saved'));
  }

  return (
    <Form
      className="flex max-w-xl flex-col gap-5"
      validationBehavior="aria"
      onSubmit={(event) => void form.handleSubmit(save)(event)}
    >
      {problem && <Problem message={problem} />}
      {!terms && (
        <Paragraph className="text-muted" size="sm">
          {t('notSaved')}
        </Paragraph>
      )}
      <FormSection title={t('money')}>
        <div className="grid grid-cols-2 gap-3">
          {MONEY_FIELDS.map(({ name, label, hint, inputMode }) => (
            <FormTextField
              key={name}
              control={form.control}
              description={t(hint)}
              inputMode={inputMode}
              isDisabled={!canEdit}
              label={t(label)}
              name={name}
            />
          ))}
        </div>
      </FormSection>
      <CancellationRules canEdit={canEdit} control={form.control} error={tiersError} />
      <FormTextField
        multiline
        control={form.control}
        description={t('notesHint')}
        isDisabled={!canEdit}
        isRequired={false}
        label={t('notes')}
        name="notes"
        rows={4}
      />
      {canEdit && (
        <PendingButton
          className="self-start"
          icon={FloppyDisk}
          isPending={form.formState.isSubmitting}
          type="submit"
        >
          {t('save')}
        </PendingButton>
      )}
    </Form>
  );
}
