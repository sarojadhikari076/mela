'use client';

import { Description, Label, Radio, RadioGroup } from '@heroui/react';
import { ORGANIZATION_OFFERS } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';

export type OffersFieldProps<Values extends FieldValues> = {
  control: Control<Values>;
  name: Path<Values>;
  /** The question, as setup asks it, or the setting's name, as Settings shows it. */
  label: string;
  description?: string;
};

/**
 * Tickets, a venue or both (decision 670): one choice, each with a line saying who it is for, so a
 * palace manager reading on a phone knows which is theirs without knowing Mela's words for it.
 */
export function OffersField<Values extends FieldValues>({
  control,
  name,
  label,
  description,
}: OffersFieldProps<Values>) {
  const t = useTranslations('offers');

  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <RadioGroup name={field.name} value={field.value} onChange={field.onChange}>
          <Label>{label}</Label>
          {description && <Description>{description}</Description>}
          {ORGANIZATION_OFFERS.map((offers) => (
            <Radio key={offers} value={offers}>
              <Radio.Content>
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                {t(`options.${offers}`)}
              </Radio.Content>
              <Description>{t(`hints.${offers}`)}</Description>
            </Radio>
          ))}
        </RadioGroup>
      )}
    />
  );
}
