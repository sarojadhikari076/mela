'use client';

import {
  Checkbox,
  Description,
  FieldError,
  Input,
  Label,
  ListBox,
  Paragraph,
  Select,
  TextField,
} from '@heroui/react';
import { MAX_ANSWER_LENGTH, type OptionGroupType } from '@ticketpulse/contracts';
import { formatMoney } from '@ticketpulse/i18n';

import type { Answer } from '../lib/basket';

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

const HEALTH_NOTE =
  'Only the event team sees this, to plan for you. It’s deleted 30 days after the event.';

function choiceLabel({ name, priceChange, isAvailable = true }: Question['choices'][number]) {
  const price = priceChange && priceChange.amountMinor > 0 ? ` (+${formatMoney(priceChange)})` : '';

  return `${name}${price}${isAvailable ? '' : ' (sold out)'}`;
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
  const { name, description, type, isRequired, isSensitive, choices } = question;
  const title = `${name}${isRequired ? '' : ' (optional)'}`;
  const accessibleName = context ? `${name} for ${context}` : name;
  const help = [description, isSensitive ? HEALTH_NOTE : ''].filter(Boolean).join(' ');
  const isInvalid = error !== undefined;

  if (type === 'TEXT') {
    return (
      <TextField
        fullWidth
        aria-label={accessibleName}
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
    return (
      <fieldset aria-label={accessibleName} className="flex flex-col gap-2">
        <legend className="pb-1 text-sm font-medium">{title}</legend>
        {choices.map((choice) => (
          <Checkbox
            key={choice.id}
            isDisabled={choice.isAvailable === false}
            isSelected={answer.choiceIds.includes(choice.id)}
            onChange={(isSelected) => {
              onChange({
                text: '',
                choiceIds: isSelected
                  ? [...answer.choiceIds, choice.id]
                  : answer.choiceIds.filter((id) => id !== choice.id),
              });
            }}
          >
            <Checkbox.Content>
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Label>{choiceLabel(choice)}</Label>
            </Checkbox.Content>
          </Checkbox>
        ))}
        {help && (
          <Paragraph size="xs" className="text-muted">
            {help}
          </Paragraph>
        )}
        {error && (
          <Paragraph size="xs" className="text-danger">
            {error}
          </Paragraph>
        )}
      </fieldset>
    );
  }

  return (
    <Select
      fullWidth
      aria-label={accessibleName}
      disabledKeys={choices.filter(({ isAvailable }) => isAvailable === false).map(({ id }) => id)}
      isInvalid={isInvalid}
      placeholder="Choose one"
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
            <ListBox.Item id={NO_ANSWER} textValue="No answer">
              No answer
            </ListBox.Item>
          )}
          {choices.map((choice) => (
            <ListBox.Item key={choice.id} id={choice.id} textValue={choiceLabel(choice)}>
              {choiceLabel(choice)}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}
