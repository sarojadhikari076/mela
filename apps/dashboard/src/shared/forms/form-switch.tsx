'use client';

import { Description, Label, Switch } from '@heroui/react';
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

export type FormSwitchProps<Values extends FieldValues> = {
  control: Control<Values>;
  name: FieldPath<Values>;
  label: string;
  description: string;
};

/** A switch with its label beside it, and its description lined up under the label. */
export function FormSwitch<Values extends FieldValues>({
  control,
  name,
  label,
  description,
}: FormSwitchProps<Values>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Switch isSelected={field.value} onChange={field.onChange}>
          <Switch.Content>
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            <Label>{label}</Label>
          </Switch.Content>
          <Description>{description}</Description>
        </Switch>
      )}
    />
  );
}
