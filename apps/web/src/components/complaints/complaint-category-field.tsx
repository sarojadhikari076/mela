'use client';

import { FieldError, Label, ListBox, Select } from '@heroui/react';
import {
  COMPLAINT_CATEGORIES,
  type createComplaintSchema,
  type CreateComplaint,
} from '@mela/contracts';
import { useTranslations } from 'next-intl';
import { Controller, useWatch, type Control } from 'react-hook-form';
import type { z } from 'zod';

/** The form's values before the schema has parsed them. */
export type ComplaintFormInput = z.input<typeof createComplaintSchema>;

export type ComplaintCategoryFieldProps = {
  control: Control<ComplaintFormInput, unknown, CreateComplaint>;
};

export function ComplaintCategoryField({ control }: ComplaintCategoryFieldProps) {
  const t = useTranslations('complaints');
  // Nothing is chosen until someone picks, though the schema's type says otherwise.
  const chosen = useWatch({ control, name: 'category' }) as CreateComplaint['category'] | undefined;

  return (
    <Controller
      control={control}
      name="category"
      render={({ field, fieldState }) => (
        <Select
          fullWidth
          isInvalid={fieldState.invalid}
          isRequired
          name={field.name}
          placeholder={t('choose')}
          validationBehavior="aria"
          value={chosen ?? null}
          onBlur={field.onBlur}
          onChange={field.onChange}
        >
          <Label>{t('category')}</Label>
          <Select.Trigger ref={field.ref}>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <FieldError>{fieldState.error?.message}</FieldError>
          <Select.Popover>
            <ListBox>
              {COMPLAINT_CATEGORIES.map((value) => (
                <ListBox.Item key={value} id={value} textValue={t(`categories.${value}`)}>
                  {t(`categories.${value}`)}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>
      )}
    />
  );
}
