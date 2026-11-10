'use client';

import { Description, FieldError, Label, ListBox, Select } from '@heroui/react';
import {
  ISSUE_KIND_LABELS,
  ISSUE_KINDS,
  type ReportIssue,
  type ReportIssueInput,
} from '@mela/contracts';
import { Controller, type Control } from 'react-hook-form';

const KIND_HINTS: Record<ReportIssue['kind'], string> = {
  LOST_ITEM: 'Something of yours went missing.',
  FOUND_ITEM: 'You picked up something that isn’t yours.',
  SAFETY: 'Something that could hurt someone.',
  ACCESSIBILITY: 'Getting in, around or seeing the show.',
  TICKETS_ENTRY: 'A ticket that won’t scan, or trouble at the gate.',
  FACILITIES: 'Toilets, water, bins, lighting and the like.',
  OTHER: 'Anything else the organiser should know.',
};

export type IssueKindFieldProps = {
  control: Control<ReportIssueInput, unknown, ReportIssue>;
  kind: ReportIssue['kind'] | undefined;
};

export function IssueKindField({ control, kind }: IssueKindFieldProps) {
  return (
    <Controller
      control={control}
      name="kind"
      render={({ field, fieldState }) => (
        <Select
          fullWidth
          isInvalid={fieldState.invalid}
          isRequired
          name={field.name}
          placeholder="Choose one"
          validationBehavior="aria"
          value={kind ?? null}
          onBlur={field.onBlur}
          onChange={field.onChange}
        >
          <Label>What’s it about?</Label>
          <Select.Trigger ref={field.ref}>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          {kind && !fieldState.invalid && <Description>{KIND_HINTS[kind]}</Description>}
          <FieldError>{fieldState.error?.message}</FieldError>
          <Select.Popover>
            <ListBox>
              {ISSUE_KINDS.map((value) => (
                <ListBox.Item key={value} id={value} textValue={ISSUE_KIND_LABELS[value]}>
                  <span className="flex flex-col">
                    <Label>{ISSUE_KIND_LABELS[value]}</Label>
                    <Description>{KIND_HINTS[value]}</Description>
                  </span>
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
