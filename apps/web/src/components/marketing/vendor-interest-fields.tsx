'use client';

import {
  Checkbox,
  CheckboxGroup,
  Description,
  FieldError,
  Label,
  Radio,
  RadioGroup,
} from '@heroui/react';
import {
  VENDOR_AREAS,
  VENDOR_CATEGORIES,
  type createVendorInterestSchema,
  type CreateVendorInterest,
  type VendorArea,
  type VendorCategory,
} from '@mela/contracts';
import { FormTextField } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { Controller, useWatch, type Control } from 'react-hook-form';
import type { z } from 'zod';

import { RADIO_CARD } from '../radio-card';

/** The form's values before the schema has parsed them. */
export type VendorFormInput = z.input<typeof createVendorInterestSchema>;

export type VendorFieldsProps = {
  control: Control<VendorFormInput, unknown, CreateVendorInterest>;
};

const isCategory = (value: string): value is VendorCategory =>
  (VENDOR_CATEGORIES as readonly string[]).includes(value);

const isArea = (value: string): value is VendorArea =>
  (VENDOR_AREAS as readonly string[]).includes(value);

/** One box a service, in doc 24's order, two to a row from `sm`. */
export function CategoriesField({ control }: VendorFieldsProps) {
  const t = useTranslations('marketing.vendors.form');

  return (
    <Controller
      control={control}
      name="categories"
      render={({ field, fieldState }) => (
        <CheckboxGroup
          className="grid grid-cols-1 gap-2 sm:grid-cols-2"
          isInvalid={fieldState.invalid}
          isRequired
          name={field.name}
          validationBehavior="aria"
          value={field.value}
          onChange={(chosen) => {
            field.onChange(chosen.filter(isCategory));
          }}
        >
          <Label className="sm:col-span-2">{t('categories')}</Label>
          <Description className="sm:col-span-2">{t('categoriesHint')}</Description>
          {VENDOR_CATEGORIES.map((category, index) => (
            <Checkbox
              key={category}
              // The first box carries the field's ref, so a refused submit focuses the group.
              inputRef={index === 0 ? field.ref : undefined}
              value={category}
            >
              <Checkbox.Content>
                <Checkbox.Control>
                  <Checkbox.Indicator />
                </Checkbox.Control>
                <Label>{t(`category.${category}`)}</Label>
              </Checkbox.Content>
            </Checkbox>
          ))}
          <FieldError className="sm:col-span-2">{fieldState.error?.message}</FieldError>
        </CheckboxGroup>
      )}
    />
  );
}

/** Where the vendor is based, as four cards a tap away, then the town when it's elsewhere. */
export function AreaField({ control }: VendorFieldsProps) {
  const t = useTranslations('marketing.vendors.form');
  const area = useWatch({ control, name: 'area' }) as VendorArea | undefined;

  return (
    <>
      <Controller
        control={control}
        name="area"
        render={({ field, fieldState }) => (
          <RadioGroup
            className="grid grid-cols-2 gap-2"
            isInvalid={fieldState.invalid}
            isRequired
            name={field.name}
            validationBehavior="aria"
            value={area ?? null}
            onChange={(value) => {
              if (isArea(value)) {
                field.onChange(value);
              }
            }}
          >
            <Label className="col-span-2">{t('area')}</Label>
            {VENDOR_AREAS.map((value, index) => (
              <Radio
                key={value}
                inputRef={index === 0 ? field.ref : undefined}
                className="mt-0"
                value={value}
              >
                <Radio.Content className={RADIO_CARD}>
                  <Radio.Control>
                    <Radio.Indicator />
                  </Radio.Control>
                  <span className="text-sm font-medium">{t(`areas.${value}`)}</span>
                </Radio.Content>
              </Radio>
            ))}
            <FieldError className="col-span-2">{fieldState.error?.message}</FieldError>
          </RadioGroup>
        )}
      />
      {area === 'ELSEWHERE' && (
        <FormTextField
          autoComplete="address-level2"
          control={control}
          isRequired
          label={t('town')}
          name="town"
        />
      )}
    </>
  );
}

export function ContactFields({ control }: VendorFieldsProps) {
  const t = useTranslations('marketing.vendors.form');

  return (
    <>
      <FormTextField
        autoComplete="name"
        control={control}
        isRequired
        label={t('name')}
        name="name"
      />
      <FormTextField
        autoComplete="organization"
        control={control}
        description={t('businessHint')}
        isRequired={false}
        label={t('business')}
        name="business"
      />
      <FormTextField
        autoComplete="tel"
        control={control}
        description={t('phoneHint')}
        inputMode="tel"
        isRequired
        label={t('phone')}
        name="phone"
        type="tel"
      />
      <FormTextField
        autoComplete="email"
        control={control}
        isRequired={false}
        label={t('email')}
        name="email"
        type="email"
      />
    </>
  );
}

/** Hidden from people and screen readers. Bots fill every field (decision 265). */
export function TrapField({ control }: VendorFieldsProps) {
  return (
    <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
      <Controller
        control={control}
        name="website"
        render={({ field }) => (
          <label>
            Website
            <input
              autoComplete="off"
              tabIndex={-1}
              value={field.value ?? ''}
              onChange={field.onChange}
            />
          </label>
        )}
      />
    </div>
  );
}
