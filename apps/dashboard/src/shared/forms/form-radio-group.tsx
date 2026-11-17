'use client';

import { Description, Label, Radio, RadioGroup } from '@heroui/react';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';

export type RadioOption = { value: string; label: string; description?: string };

export type FormRadioGroupProps<Values extends FieldValues> = {
  control: Control<Values>;
  name: Path<Values>;
  label: string;
  description?: string;
  options: readonly RadioOption[];
  orientation?: 'horizontal' | 'vertical';
};

/**
 * A HeroUI radio group wired to React Hook Form: one choice of a few, each with an optional line
 * under it. `Radio.Content` is the radio itself, so its label is what a person presses.
 */
export function FormRadioGroup<Values extends FieldValues>({
  control,
  name,
  label,
  description,
  options,
  orientation = 'vertical',
}: FormRadioGroupProps<Values>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <RadioGroup
          name={field.name}
          orientation={orientation}
          value={field.value}
          onChange={field.onChange}
        >
          <Label>{label}</Label>
          {description && <Description>{description}</Description>}
          {options.map((option) => (
            <Radio key={option.value} value={option.value}>
              <Radio.Content>
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                {option.label}
              </Radio.Content>
              {option.description && <Description>{option.description}</Description>}
            </Radio>
          ))}
        </RadioGroup>
      )}
    />
  );
}
