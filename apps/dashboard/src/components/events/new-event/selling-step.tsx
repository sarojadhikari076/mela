'use client';

import { Disclosure, Label, ListBox, Select } from '@heroui/react';
import { REFUND_POLICIES, type CurrencyCode } from '@mela/contracts';
import { FormTextField } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { Controller, useWatch, type Control } from 'react-hook-form';

import { FormRadioGroup } from '../../../shared/forms/form-radio-group';
import { FormSwitch } from '../../../shared/forms/form-switch';
import { FeeModeField } from '../event-form-fields';
import type { EventFormValues } from '../event-form-values';

/** The ages a door usually checks. Anything else is set on the event later. */
const AGES = ['', '16', '18', '21'] as const;
const ALL_AGES = 'all';

type SellingStepProps = {
  control: Control<EventFormValues>;
  currency: CurrencyCode;
  /** Listing waits on discovery being on for the organisation (decision 493). */
  canList: boolean;
};

type MinimumAgeFieldProps = { control: Control<EventFormValues> };

function MinimumAgeField({ control }: MinimumAgeFieldProps) {
  const t = useTranslations('eventForm.fields');
  const words = useTranslations('newEvent');

  return (
    <Controller
      control={control}
      name="minimumAge"
      render={({ field }) => (
        <Select
          fullWidth
          name={field.name}
          value={field.value === '' ? ALL_AGES : field.value}
          onChange={(value) => {
            field.onChange(value === ALL_AGES ? '' : String(value));
          }}
        >
          <Label>{t('minimumAge')}</Label>
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              {AGES.map((age) => {
                const label =
                  age === '' ? words('allAges') : words('agePlus', { age: Number(age) });

                return (
                  <ListBox.Item key={age || ALL_AGES} id={age || ALL_AGES} textValue={label}>
                    {label}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                );
              })}
            </ListBox>
          </Select.Popover>
        </Select>
      )}
    />
  );
}

/** Selling: every field has a default, so a first event can be created from here at once. */
export function SellingStep({ control, currency, canList }: SellingStepProps) {
  const t = useTranslations('eventForm.fields');
  const labels = useTranslations('eventLabels');
  const words = useTranslations('newEvent');
  const refundPolicy = useWatch({ control, name: 'refundPolicy' });
  const feeMode = useWatch({ control, name: 'feeMode' });

  return (
    <>
      <FormRadioGroup
        control={control}
        label={t('refundPolicy')}
        name="refundPolicy"
        options={REFUND_POLICIES.map((value) => ({
          value,
          label: labels(`refundPolicy.${value}`),
        }))}
      />
      {refundPolicy === 'CUSTOM' && (
        <FormTextField
          multiline
          control={control}
          label={t('ownPolicy')}
          name="refundPolicyDetails"
        />
      )}
      <MinimumAgeField control={control} />
      {canList && (
        <FormSwitch
          control={control}
          description={words('listedHint')}
          label={words('listed')}
          name="isListed"
        />
      )}
      <Disclosure>
        <Disclosure.Heading>
          <Disclosure.Trigger className="text-sm text-muted">
            {words('advanced')}
            <Disclosure.Indicator />
          </Disclosure.Trigger>
        </Disclosure.Heading>
        <Disclosure.Content>
          <Disclosure.Body className="pt-3">
            <FeeModeField
              control={control}
              currency={currency}
              feeMode={feeMode}
              isDisabled={false}
            />
          </Disclosure.Body>
        </Disclosure.Content>
      </Disclosure>
    </>
  );
}
