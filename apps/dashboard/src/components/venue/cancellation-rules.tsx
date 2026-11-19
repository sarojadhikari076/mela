'use client';

import { Plus, TrashBin } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { MAX_CANCELLATION_TIERS } from '@mela/contracts';
import { FormTextField, IconButton, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useFieldArray, type Control } from 'react-hook-form';

import { FormSection } from '../../shared/forms/form-section';

import type { TermsValues } from './terms-values';

export type CancellationRulesProps = {
  control: Control<TermsValues>;
  canEdit: boolean;
  /** A rule across the rows, such as keeping less closer in, which no one row owns. */
  error: string | undefined;
};

/** What a venue keeps if a family cancels: a row a rule, from the furthest out. */
export function CancellationRules({ control, canEdit, error }: CancellationRulesProps) {
  const t = useTranslations('venue.terms');
  const tiers = useFieldArray({ control, name: 'cancellation' });

  return (
    <FormSection title={t('cancellation')}>
      {error && <Problem message={error} />}
      {tiers.fields.map((tier, index) => (
        <div key={tier.id} className="flex items-end gap-2">
          <FormTextField
            control={control}
            inputMode="numeric"
            isDisabled={!canEdit}
            label={t('daysBefore')}
            name={`cancellation.${index}.daysBefore`}
          />
          <FormTextField
            control={control}
            inputMode="decimal"
            isDisabled={!canEdit}
            label={t('keep')}
            name={`cancellation.${index}.keep`}
          />
          {canEdit && (
            <IconButton
              icon={TrashBin}
              label={t('removeTier', { number: index + 1 })}
              variant="tertiary"
              onPress={() => {
                tiers.remove(index);
              }}
            />
          )}
        </div>
      ))}
      {canEdit && tiers.fields.length < MAX_CANCELLATION_TIERS && (
        <Button
          className="self-start"
          size="sm"
          variant="secondary"
          onPress={() => {
            tiers.append({ daysBefore: '', keep: '' });
          }}
        >
          <Plus aria-hidden />
          {t('addTier')}
        </Button>
      )}
    </FormSection>
  );
}
