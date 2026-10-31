'use client';

import { Description, Label, Switch } from '@heroui/react';
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

/**
 * A switch beside its label and description. HeroUI stacks the control above a row, which squeezes
 * the label into a narrow column once there's a description.
 */
export function FormSwitch<Values extends FieldValues>({
  control,
  name,
  label,
  description,
}: {
  control: Control<Values>;
  name: FieldPath<Values>;
  label: string;
  description: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Switch
          className="flex-row items-start gap-3"
          isSelected={field.value}
          onChange={field.onChange}
        >
          <Switch.Control>
            <Switch.Thumb />
          </Switch.Control>
          <Switch.Content className="flex-col items-start gap-0.5">
            <Label>{label}</Label>
            <Description>{description}</Description>
          </Switch.Content>
        </Switch>
      )}
    />
  );
}
