'use client';

import { Description, Label, Switch } from '@heroui/react';
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

export type FormSwitchProps<Values extends FieldValues> = {
  control: Control<Values>;
  name: FieldPath<Values>;
  label: string;
  description?: string;
  /** For a form whose event can no longer be edited, like every other field here. */
  isDisabled?: boolean;
};

/** A switch with its label beside it, and its description lined up under the label. */
export function FormSwitch<Values extends FieldValues>({
  control,
  name,
  label,
  description,
  isDisabled = false,
}: FormSwitchProps<Values>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Switch isDisabled={isDisabled} isSelected={field.value} onChange={field.onChange}>
          <Switch.Content>
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            <Label>{label}</Label>
          </Switch.Content>
          {description !== undefined && <Description>{description}</Description>}
        </Switch>
      )}
    />
  );
}
