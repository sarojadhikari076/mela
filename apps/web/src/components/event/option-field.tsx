'use client';

import { Checkbox, Label, ListBox, Select } from '@heroui/react';
import type { PublicTicket } from '@ticketpulse/contracts';
import { formatMoney } from '@ticketpulse/i18n';

type Option = PublicTicket['options'][number];

function choiceLabel({ name, priceChange, isAvailable }: Option['choices'][number]): string {
  const price = priceChange.amountMinor > 0 ? ` (+${formatMoney(priceChange)})` : '';

  return `${name}${price}${isAvailable ? '' : ' (sold out)'}`;
}

/** One question about a ticket, asked once a buyer has chosen some. */
export function OptionField({
  ticketName,
  option,
  chosen,
  onChange,
}: {
  ticketName: string;
  option: Option;
  chosen: string[];
  onChange: (ids: string[]) => void;
}) {
  const label = `${option.name}${option.isRequired ? '' : ' (optional)'}`;

  if (option.isMultiple) {
    return (
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">{label}</legend>
        {option.choices.map((choice) => (
          <Checkbox
            key={choice.id}
            isDisabled={!choice.isAvailable}
            isSelected={chosen.includes(choice.id)}
            onChange={(isSelected) => {
              onChange(
                isSelected ? [...chosen, choice.id] : chosen.filter((id) => id !== choice.id),
              );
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
      </fieldset>
    );
  }

  return (
    <Select
      fullWidth
      aria-label={`${option.name} for ${ticketName}`}
      disabledKeys={option.choices.filter((choice) => !choice.isAvailable).map(({ id }) => id)}
      value={chosen[0] ?? null}
      onChange={(value) => {
        onChange(value === null ? [] : [String(value)]);
      }}
    >
      <Label>{label}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {option.choices.map((choice) => (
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
