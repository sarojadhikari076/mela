'use client';

import { ORGANIZATION_OFFERS } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import type { Control, FieldValues, Path } from 'react-hook-form';

import { FormRadioGroup } from './form-radio-group';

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
export function OffersField<Values extends FieldValues>(props: OffersFieldProps<Values>) {
  const t = useTranslations('offers');

  return (
    <FormRadioGroup
      {...props}
      options={ORGANIZATION_OFFERS.map((offers) => ({
        value: offers,
        label: t(`options.${offers}`),
        description: t(`hints.${offers}`),
      }))}
    />
  );
}
