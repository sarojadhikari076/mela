'use client';

import { ArrowUp, TrashBin } from '@gravity-ui/icons';
import { Button, ButtonGroup, Paragraph } from '@heroui/react';
import {
  MAX_CHOICES_PER_OPTION_GROUP,
  type CurrencyCode,
  type OptionGroupScope,
} from '@mela/contracts';
import { currencySymbol } from '@mela/i18n';
import { FormTextField } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useFieldArray, type Control } from 'react-hook-form';

import { FormSection } from '../../shared/forms/form-section';

import type { OptionFormValues } from './option-group-form';

export type OptionChoicesProps = {
  control: Control<OptionFormValues>;
  scope: OptionGroupScope;
  /** How many of each choice are already sold or held, so stock can't be set below it. */
  taken: Map<string, number>;
  /** The event's, which every extra cost is in (decision 430). */
  currency: CurrencyCode;
};

/**
 * The answers a buyer picks from, in the order they are asked. Only a per-item option has a price
 * and stock of its own: a whole-order question is asked once, so there is nothing to charge for or
 * run out of.
 */
export function OptionChoices({ control, scope, taken, currency }: OptionChoicesProps) {
  const { fields, append, remove, move } = useFieldArray({ control, name: 'choices' });
  const t = useTranslations('options.choices');

  return (
    <FormSection title={t('title')}>
      {scope === 'PER_ITEM' && (
        <Paragraph size="sm" className="text-muted">
          {t('hint')}
        </Paragraph>
      )}
      {fields.map((field, index) => {
        const inUse = field.choiceId ? (taken.get(field.choiceId) ?? 0) : 0;

        return (
          <div
            key={field.id}
            aria-label={t('group', { index: index + 1 })}
            className="flex flex-col gap-3 rounded-2xl border border-separator p-3"
            role="group"
          >
            <div className="flex items-start gap-1">
              <div className="min-w-0 flex-1">
                <FormTextField
                  control={control}
                  name={`choices.${index}.name`}
                  label={t('choice')}
                />
              </div>
              <ButtonGroup className="mt-6" size="sm" variant="tertiary">
                <Button
                  isIconOnly
                  aria-label={t('moveUp', { index: index + 1 })}
                  isDisabled={index === 0}
                  onPress={() => {
                    move(index, index - 1);
                  }}
                >
                  <ArrowUp aria-hidden />
                </Button>
                <Button
                  isIconOnly
                  aria-label={t('remove', { index: index + 1 })}
                  onPress={() => {
                    remove(index);
                  }}
                >
                  <ButtonGroup.Separator />
                  <TrashBin aria-hidden />
                </Button>
              </ButtonGroup>
            </div>
            {scope === 'PER_ITEM' && (
              <div className="grid grid-cols-2 gap-3">
                <FormTextField
                  control={control}
                  name={`choices.${index}.price`}
                  label={t('extraCost', { symbol: currencySymbol(currency) })}
                  isRequired={false}
                />
                <FormTextField
                  control={control}
                  name={`choices.${index}.capacity`}
                  label={t('stock')}
                  isRequired={false}
                  description={inUse > 0 ? t('inUse', { count: inUse }) : t('noLimit')}
                />
              </div>
            )}
          </div>
        );
      })}
      <Button
        className="self-start"
        isDisabled={fields.length >= MAX_CHOICES_PER_OPTION_GROUP}
        size="sm"
        variant="secondary"
        onPress={() => {
          append({ choiceId: null, name: '', price: '', capacity: '' });
        }}
      >
        {t('add')}
      </Button>
    </FormSection>
  );
}
