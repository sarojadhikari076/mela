'use client';

import { ArrowUp, TrashBin } from '@gravity-ui/icons';
import { Button, Paragraph } from '@heroui/react';
import { MAX_CHOICES_PER_OPTION_GROUP, type OptionGroupScope } from '@ticketpulse/contracts';
import { FormTextField } from '@ticketpulse/ui';
import { useFieldArray, type Control } from 'react-hook-form';

import { FormSection } from '../../shared/forms/form-section';

import type { OptionFormValues } from './option-group-form';

export type OptionChoicesProps = {
  control: Control<OptionFormValues>;
  scope: OptionGroupScope;
  /** How many of each choice are already sold or held, so stock can't be set below it. */
  taken: Map<string, number>;
};

/**
 * The answers a buyer picks from, in the order they are asked. Only a per-item option has a price
 * and stock of its own: a whole-order question is asked once, so there is nothing to charge for or
 * run out of.
 */
export function OptionChoices({ control, scope, taken }: OptionChoicesProps) {
  const { fields, append, remove, move } = useFieldArray({ control, name: 'choices' });

  return (
    <FormSection title="Choices">
      {scope === 'PER_ITEM' && (
        <Paragraph size="sm" className="text-muted">
          Extra cost is added to the ticket price, and fees are worked out on the total. Stock is
          shared by every ticket that offers the choice.
        </Paragraph>
      )}
      {fields.map((field, index) => {
        const inUse = field.choiceId ? (taken.get(field.choiceId) ?? 0) : 0;

        return (
          <div
            key={field.id}
            aria-label={`Choice ${String(index + 1)}`}
            className="flex flex-col gap-3 rounded-2xl border border-separator p-3"
            role="group"
          >
            <div className="flex items-start gap-1">
              <div className="min-w-0 flex-1">
                <FormTextField control={control} name={`choices.${index}.name`} label="Choice" />
              </div>
              <Button
                isIconOnly
                aria-label={`Move choice ${String(index + 1)} up`}
                className="mt-6"
                isDisabled={index === 0}
                size="sm"
                variant="ghost"
                onPress={() => {
                  move(index, index - 1);
                }}
              >
                <ArrowUp aria-hidden />
              </Button>
              <Button
                isIconOnly
                aria-label={`Remove choice ${String(index + 1)}`}
                className="mt-6"
                size="sm"
                variant="ghost"
                onPress={() => {
                  remove(index);
                }}
              >
                <TrashBin aria-hidden />
              </Button>
            </div>
            {scope === 'PER_ITEM' && (
              <div className="grid grid-cols-2 gap-3">
                <FormTextField
                  control={control}
                  name={`choices.${index}.price`}
                  label="Extra cost (£)"
                  isRequired={false}
                />
                <FormTextField
                  control={control}
                  name={`choices.${index}.capacity`}
                  label="Stock"
                  isRequired={false}
                  description={inUse > 0 ? `${String(inUse)} sold or held` : 'Blank means no limit'}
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
        Add choice
      </Button>
    </FormSection>
  );
}
