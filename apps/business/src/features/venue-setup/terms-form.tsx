import { zodResolver } from '@hookform/resolvers/zod';
import { MAX_CANCELLATION_TIERS, type BookingTerms, type BookingTermsInput } from '@mela/contracts';
import { Section } from '@mela/native/ui/section';
import { useState } from 'react';
import { useFieldArray, useForm, type Control } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { useDiscardGuard } from '../../shared/discard-guard';
import { FormField, Notice } from '../../shared/form-parts';

import {
  STARTING_TERMS,
  termsBody,
  termsFormSchema,
  termsValuesOf,
  type TermsValues,
} from './terms-values';
import { AddLineButton, FormButtons, FormProblem, RemoveLineButton } from './venue-form-parts';

export type TermsFormProps = {
  /** Null until the venue saves its own, when the form starts from suggestions and says so. */
  terms: BookingTerms | null;
  /** Null once saved, else why not. */
  onSave: (body: BookingTermsInput) => Promise<string | null>;
};

type TiersProps = { control: Control<TermsValues>; error: string | undefined };

/**
 * What a venue keeps if a family cancels: a rule a line, its days and its share side by side under
 * short labels so the two fields line up, its own minus at its end, and up to six.
 */
function Tiers({ control, error }: TiersProps) {
  const t = useTranslations('venue.terms');
  const words = useTranslations('venueApp');
  const tiers = useFieldArray({ control, name: 'cancellation' });

  return (
    <Section footer={words('tiersHint')} title={t('cancellation')}>
      <View className="gap-3">
        {error !== undefined && <FormProblem>{error}</FormProblem>}
        {tiers.fields.map((tier, index) => (
          <View className="flex-row items-start gap-3" key={tier.id}>
            <View className="flex-1">
              <FormField
                control={control}
                kind="count"
                label={words('tierDays')}
                name={`cancellation.${index}.daysBefore`}
              />
            </View>
            <View className="flex-1">
              <FormField
                control={control}
                kind="share"
                label={words('tierKeep')}
                name={`cancellation.${index}.keep`}
              />
            </View>
            <View className="pt-7">
              <RemoveLineButton
                label={t('removeTier', { number: index + 1 })}
                onPress={() => {
                  tiers.remove(index);
                }}
              />
            </View>
          </View>
        ))}
        {tiers.fields.length < MAX_CANCELLATION_TIERS && (
          <AddLineButton
            label={t('addTier')}
            onPress={() => {
              tiers.append({ daysBefore: '', keep: '' }, { shouldFocus: true });
            }}
          />
        )}
      </View>
    </Section>
  );
}

type MoneyProps = { control: Control<TermsValues> };

/** The advance, when the balance and the final plates are due, and how long a hold lasts. */
function Money({ control }: MoneyProps) {
  const t = useTranslations('venue.terms');
  const words = useTranslations('venueApp');

  return (
    <Section title={t('money')}>
      <View className="gap-4">
        <FormField
          control={control}
          description={t('advanceHint')}
          kind="share"
          label={t('advance')}
          name="advance"
        />
        <FormField
          control={control}
          description={t('balanceHint')}
          kind="count"
          label={words('balanceLabel')}
          name="balanceDueDays"
        />
        <FormField
          control={control}
          description={words('holdHint')}
          kind="count"
          label={words('holdLabel')}
          name="holdDays"
        />
        <FormField
          control={control}
          description={t('guaranteeHint')}
          kind="count"
          label={words('guaranteeLabel')}
          name="guaranteeDays"
        />
      </View>
    </Section>
  );
}

/**
 * A venue's booking terms, which every booking copies (decision 1020, doc 22): the advance that
 * confirms one, when the balance and the final plates are due, how long a hold lasts, what is kept
 * on a cancellation, and anything else the family reads. Unsaved terms start from suggestions.
 */
export function TermsForm({ terms, onSave }: TermsFormProps) {
  const t = useTranslations('venue.terms');
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<TermsValues>({
    resolver: zodResolver(termsFormSchema(t)),
    defaultValues: terms ? termsValuesOf(terms) : STARTING_TERMS,
  });
  useDiscardGuard(formState);
  // A rule across the rows lands on the list itself, which the resolver reports as its message.
  const tiersError =
    formState.errors.cancellation?.root?.message ?? formState.errors.cancellation?.message;
  const submit = handleSubmit(async (values) => {
    setProblem(null);
    setProblem(await onSave(termsBody(values)));
  });

  return (
    <View className="gap-6">
      {problem !== null && <Notice status="danger" title={problem} />}
      {terms === null && <Notice status="warning" title={t('notSaved')} />}
      <Money control={control} />
      <Tiers control={control} error={tiersError} />
      <FormField
        control={control}
        description={t('notesHint')}
        kind="paragraph"
        label={t('notes')}
        name="notes"
      />
      <FormButtons
        isBusy={formState.isSubmitting}
        onSave={() => {
          void submit();
        }}
        saveLabel={t('save')}
      />
    </View>
  );
}
