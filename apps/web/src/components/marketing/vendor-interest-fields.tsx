'use client';

import { FieldError, Label, ListBox, Select } from '@heroui/react';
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

/** The form's values before the schema has parsed them. */
export type VendorFormInput = z.input<typeof createVendorInterestSchema>;

export type VendorFieldsProps = {
  control: Control<VendorFormInput, unknown, CreateVendorInterest>;
};

const isCategory = (value: unknown): value is VendorCategory =>
  (VENDOR_CATEGORIES as readonly unknown[]).includes(value);

const isArea = (value: unknown): value is VendorArea =>
  (VENDOR_AREAS as readonly unknown[]).includes(value);

/** The services, in doc 24's order, picked several at once in the space of one field. */
export function CategoriesField({ control }: VendorFieldsProps) {
  const t = useTranslations('marketing.vendors.form');

  return (
    <Controller
      control={control}
      name="categories"
      render={({ field, fieldState }) => (
        <Select
          fullWidth
          isInvalid={fieldState.invalid}
          isRequired
          name={field.name}
          placeholder={t('categoriesPlaceholder')}
          selectionMode="multiple"
          validationBehavior="aria"
          value={field.value}
          onBlur={field.onBlur}
          onChange={(chosen) => {
            field.onChange(Array.isArray(chosen) ? chosen.filter(isCategory) : []);
          }}
        >
          <Label>{t('categories')}</Label>
          <Select.Trigger ref={field.ref}>
            {/* The chosen services by comma, in the page's language: React Aria's own list joins
                them with an English "and", and the labels already hold "and" and "र". */}
            <Select.Value>
              {({ isPlaceholder, defaultChildren }) =>
                isPlaceholder
                  ? defaultChildren
                  : field.value.map((chosen) => t(`category.${chosen}`)).join(', ')
              }
            </Select.Value>
            <Select.Indicator />
          </Select.Trigger>
          <FieldError>{fieldState.error?.message}</FieldError>
          <Select.Popover>
            <ListBox selectionMode="multiple">
              {VENDOR_CATEGORIES.map((category) => (
                <ListBox.Item key={category} id={category} textValue={t(`category.${category}`)}>
                  {t(`category.${category}`)}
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

/** Where the vendor is based. */
export function AreaField({ control }: VendorFieldsProps) {
  const t = useTranslations('marketing.vendors.form');
  const area = useWatch({ control, name: 'area' }) as VendorArea | undefined;

  return (
    <Controller
      control={control}
      name="area"
      render={({ field, fieldState }) => (
        <Select
          fullWidth
          isInvalid={fieldState.invalid}
          isRequired
          name={field.name}
          placeholder={t('areaPlaceholder')}
          validationBehavior="aria"
          value={area ?? null}
          onBlur={field.onBlur}
          onChange={(value) => {
            if (isArea(value)) {
              field.onChange(value);
            }
          }}
        >
          <Label>{t('area')}</Label>
          <Select.Trigger ref={field.ref}>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <FieldError>{fieldState.error?.message}</FieldError>
          <Select.Popover>
            <ListBox>
              {VENDOR_AREAS.map((value) => (
                <ListBox.Item key={value} id={value} textValue={t(`areas.${value}`)}>
                  {t(`areas.${value}`)}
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

/** The town, asked only of a vendor based outside the Valley, on a row of its own. */
export function TownField({ control }: VendorFieldsProps) {
  const t = useTranslations('marketing.vendors.form');
  const area = useWatch({ control, name: 'area' }) as VendorArea | undefined;

  return area === 'ELSEWHERE' ? (
    <FormTextField
      autoComplete="address-level2"
      control={control}
      isRequired
      label={t('town')}
      name="town"
    />
  ) : null;
}

/** The name families know the business by, beside where it is based. */
export function BusinessField({ control }: VendorFieldsProps) {
  const t = useTranslations('marketing.vendors.form');

  return (
    <FormTextField
      autoComplete="organization"
      control={control}
      isRequired={false}
      label={t('business')}
      name="business"
    />
  );
}

/** Who to call, side by side wherever two fit. */
export function ContactFields({ control }: VendorFieldsProps) {
  const t = useTranslations('marketing.vendors.form');

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <FormTextField
        autoComplete="name"
        control={control}
        isRequired
        label={t('name')}
        name="name"
      />
      <FormTextField
        autoComplete="tel"
        control={control}
        inputMode="tel"
        isRequired
        label={t('phone')}
        name="phone"
        type="tel"
      />
    </div>
  );
}

/** A page of their work, the full width, so its hint stays on one line. */
export function LinkField({ control }: VendorFieldsProps) {
  const t = useTranslations('marketing.vendors.form');

  return (
    <FormTextField
      control={control}
      description={t('linkHint')}
      inputMode="url"
      isRequired={false}
      label={t('link')}
      name="link"
    />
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
