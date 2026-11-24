'use client';

import { Checkbox, CheckboxGroup, FieldError, Label, Radio, RadioGroup } from '@heroui/react';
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

/**
 * A choice as a chip: a tap toggles it, the chosen ones take the accent, and a row of them flows
 * onto the next line between chips rather than inside a label. Nine services as a list of boxes
 * filled a phone's screen; as chips they take three or four lines.
 */
const CHIP =
  'group flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-border bg-surface px-3.5 text-sm whitespace-nowrap transition-colors data-[hovered=true]:bg-surface-secondary data-[focus-visible=true]:ring-2 data-[focus-visible=true]:ring-focus data-[selected=true]:border-accent data-[selected=true]:bg-accent-soft data-[selected=true]:text-accent-soft-foreground';

const isCategory = (value: string): value is VendorCategory =>
  (VENDOR_CATEGORIES as readonly string[]).includes(value);

const isArea = (value: string): value is VendorArea =>
  (VENDOR_AREAS as readonly string[]).includes(value);

/** The services, in doc 24's order, as chips. */
export function CategoriesField({ control }: VendorFieldsProps) {
  const t = useTranslations('marketing.vendors.form');

  return (
    <Controller
      control={control}
      name="categories"
      render={({ field, fieldState }) => (
        <CheckboxGroup
          className="flex flex-col gap-2"
          isInvalid={fieldState.invalid}
          isRequired
          name={field.name}
          validationBehavior="aria"
          value={field.value}
          onChange={(chosen) => {
            field.onChange(chosen.filter(isCategory));
          }}
        >
          <Label>{t('categories')}</Label>
          <div className="flex flex-wrap gap-2">
            {VENDOR_CATEGORIES.map((category, index) => (
              <Checkbox
                key={category}
                // The first chip carries the field's ref, so a refused submit focuses the group.
                inputRef={index === 0 ? field.ref : undefined}
                className="mt-0"
                value={category}
              >
                <Checkbox.Content className={CHIP}>
                  <Checkbox.Control className="size-4">
                    <Checkbox.Indicator />
                  </Checkbox.Control>
                  {t(`category.${category}`)}
                </Checkbox.Content>
              </Checkbox>
            ))}
          </div>
          <FieldError>{fieldState.error?.message}</FieldError>
        </CheckboxGroup>
      )}
    />
  );
}

/** Where the vendor is based, as four chips, then the town when it's elsewhere. */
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
            className="flex flex-col gap-2"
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
            <Label>{t('area')}</Label>
            <div className="flex flex-wrap gap-2">
              {VENDOR_AREAS.map((value, index) => (
                <Radio
                  key={value}
                  inputRef={index === 0 ? field.ref : undefined}
                  className="mt-0"
                  value={value}
                >
                  <Radio.Content className={CHIP}>
                    <Radio.Control className="size-4">
                      <Radio.Indicator />
                    </Radio.Control>
                    {t(`areas.${value}`)}
                  </Radio.Content>
                </Radio>
              ))}
            </div>
            <FieldError>{fieldState.error?.message}</FieldError>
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

/** Who they are and how to reach them, two to a row wherever two fit. */
export function PersonFields({ control }: VendorFieldsProps) {
  const t = useTranslations('marketing.vendors.form');

  return (
    <>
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
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormTextField
          autoComplete="organization"
          control={control}
          isRequired={false}
          label={t('business')}
          name="business"
        />
        <FormTextField
          control={control}
          description={t('linkHint')}
          inputMode="url"
          isRequired={false}
          label={t('link')}
          name="link"
        />
      </div>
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
