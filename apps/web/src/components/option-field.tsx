'use client';

import {
  Checkbox,
  CheckboxGroup,
  Description,
  FieldError,
  Input,
  Label,
  ListBox,
  Select,
  TextField,
} from '@heroui/react';
import type { Answer } from '@mela/buyer-core';
import { MAX_ANSWER_LENGTH, type OptionGroupType } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { useTranslations } from 'next-intl';

/** Choosing this clears an optional question, because a list can't otherwise be unset. */
const NO_ANSWER = 'no-answer';

export type Question = {
  id: string;
  name: string;
  description: string;
  type: OptionGroupType;
  isRequired: boolean;
  isSensitive: boolean;
  choices: {
    id: string;
    name: string;
    priceChange?: { amountMinor: number; currency: string };
    isAvailable?: boolean;
  }[];
};

type Choice = Question['choices'][number];

/** A choice with what it adds to the price, and whether it has gone, in `soldOut`'s words. */
function choiceLabel({ name, priceChange, isAvailable = true }: Choice, soldOut: string) {
  const price = priceChange && priceChange.amountMinor > 0 ? ` (+${formatMoney(priceChange)})` : '';

  return `${name}${price}${isAvailable ? '' : soldOut}`;
}

export type OptionFieldProps = {
  question: Question;
  /** Tells apart the same question asked about two tickets, for a screen reader. */
  context?: string;
  answer: Answer;
  error?: string | undefined;
  onChange: (answer: Answer) => void;
};

/** One question: a list to pick from, boxes to tick, or a place to type. */
export function OptionField({ question, context, answer, error, onChange }: OptionFieldProps) {
  const t = useTranslations('checkout.form');
  const { name, description, type, isRequired, isSensitive, choices } = question;
  const labelOf = (choice: Choice) => choiceLabel(choice, t('soldOut'));
  // Named by the visible label alone: an `aria-label` beside it is read as well, so twice.
  const title = (
    <>
      {name}
      {isRequired ? '' : t('optional')}
      {context && <span className="sr-only">{t('forContext', { context })}</span>}
    </>
  );
  const help = [description, isSensitive ? t('sensitive') : ''].filter(Boolean).join(' ');
  const isInvalid = error !== undefined;

  if (type === 'TEXT') {
    return (
      <TextField
        fullWidth
        isInvalid={isInvalid}
        validationBehavior="aria"
        value={answer.text}
        onChange={(text) => {
          onChange({ choiceIds: [], text });
        }}
      >
        <Label>{title}</Label>
        <Input maxLength={MAX_ANSWER_LENGTH} />
        {help && !isInvalid && <Description>{help}</Description>}
        <FieldError>{error}</FieldError>
      </TextField>
    );
  }

  if (type === 'MULTIPLE_CHOICE') {
    // A group, so the error is the group's description and is read with it, as on a list.
    return (
      <CheckboxGroup
        className="flex flex-col gap-2"
        isInvalid={isInvalid}
        validationBehavior="aria"
        value={answer.choiceIds}
        onChange={(choiceIds) => {
          onChange({ text: '', choiceIds });
        }}
      >
        <Label>{title}</Label>
        {help && !isInvalid && <Description>{help}</Description>}
        {choices.map((choice) => (
          <Checkbox key={choice.id} isDisabled={choice.isAvailable === false} value={choice.id}>
            <Checkbox.Content>
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Label>{labelOf(choice)}</Label>
            </Checkbox.Content>
          </Checkbox>
        ))}
        <FieldError>{error}</FieldError>
      </CheckboxGroup>
    );
  }

  return (
    <Select
      fullWidth
      disabledKeys={choices.filter(({ isAvailable }) => isAvailable === false).map(({ id }) => id)}
      isInvalid={isInvalid}
      placeholder={t('chooseOne')}
      validationBehavior="aria"
      value={answer.choiceIds[0] ?? null}
      onChange={(value) => {
        onChange({
          text: '',
          choiceIds: value === null || value === NO_ANSWER ? [] : [String(value)],
        });
      }}
    >
      <Label>{title}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      {help && !isInvalid && <Description>{help}</Description>}
      <FieldError>{error}</FieldError>
      <Select.Popover>
        <ListBox>
          {!isRequired && answer.choiceIds.length > 0 && (
            <ListBox.Item id={NO_ANSWER} textValue={t('noAnswer')}>
              {t('noAnswer')}
            </ListBox.Item>
          )}
          {choices.map((choice) => (
            <ListBox.Item key={choice.id} id={choice.id} textValue={labelOf(choice)}>
              {labelOf(choice)}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}
