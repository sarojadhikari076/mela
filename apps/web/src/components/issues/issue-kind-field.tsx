'use client';

import { Description, FieldError, Label, ListBox, Select } from '@heroui/react';
import { ISSUE_KINDS, type ReportIssue, type ReportIssueInput } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import { Controller, type Control } from 'react-hook-form';

export type IssueKindFieldProps = {
  control: Control<ReportIssueInput, unknown, ReportIssue>;
  kind: ReportIssue['kind'] | undefined;
};

export function IssueKindField({ control, kind }: IssueKindFieldProps) {
  const t = useTranslations('issues');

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
          placeholder={t('report.choose')}
          validationBehavior="aria"
          value={kind ?? null}
          onBlur={field.onBlur}
          onChange={field.onChange}
        >
          <Label>{t('report.kind')}</Label>
          <Select.Trigger ref={field.ref}>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          {kind && !fieldState.invalid && <Description>{t(`hints.${kind}`)}</Description>}
          <FieldError>{fieldState.error?.message}</FieldError>
          <Select.Popover>
            <ListBox>
              {ISSUE_KINDS.map((value) => (
                <ListBox.Item key={value} id={value} textValue={t(`kinds.${value}`)}>
                  <span className="flex flex-col">
                    <Label>{t(`kinds.${value}`)}</Label>
                    <Description>{t(`hints.${value}`)}</Description>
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
