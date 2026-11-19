'use client';

import { Description, FieldError, Label, Radio, RadioGroup } from '@heroui/react';
import { ISSUE_KINDS, type IssueKind } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';

import { RADIO_CARD } from '../radio-card';

function isIssueKind(value: string): value is IssueKind {
  return (ISSUE_KINDS as readonly string[]).includes(value);
}

export type IssueKindFieldProps<Values extends FieldValues> = {
  control: Control<Values>;
  name: Path<Values>;
  kind: IssueKind | undefined;
};

/**
 * What the report is about, as cards a tap away rather than a list to open (spec 4.5, decision
 * 870). All seven kinds stay: Safety alone makes a report urgent (decision 268), and the team's
 * list filters by the rest. The chosen one's hint says what it covers.
 */
export function IssueKindField<Values extends FieldValues>({
  control,
  name,
  kind,
}: IssueKindFieldProps<Values>) {
  const t = useTranslations('issues');

  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <RadioGroup
          className="grid grid-cols-1 gap-2 sm:grid-cols-2"
          isInvalid={fieldState.invalid}
          isRequired
          name={field.name}
          validationBehavior="aria"
          value={kind ?? null}
          onChange={(value) => {
            if (isIssueKind(value)) {
              field.onChange(value);
            }
          }}
        >
          <Label className="sm:col-span-2">{t('report.kind')}</Label>
          {ISSUE_KINDS.map((value, index) => (
            <Radio
              key={value}
              // The first card carries the field's ref, so a refused submit focuses the group.
              inputRef={index === 0 ? field.ref : undefined}
              // One to a row on a phone, where two would wrap "Toilets, water or facilities" onto
              // two lines; two from `sm`, where seven don't pair, so the last takes the row.
              className={index === ISSUE_KINDS.length - 1 ? 'mt-0 sm:col-span-2' : 'mt-0'}
              value={value}
            >
              <Radio.Content className={RADIO_CARD}>
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                <span className="text-sm font-medium">{t(`kinds.${value}`)}</span>
              </Radio.Content>
            </Radio>
          ))}
          {kind && !fieldState.invalid && (
            <Description className="sm:col-span-2">{t(`hints.${kind}`)}</Description>
          )}
          <FieldError className="sm:col-span-2">{fieldState.error?.message}</FieldError>
        </RadioGroup>
      )}
    />
  );
}
