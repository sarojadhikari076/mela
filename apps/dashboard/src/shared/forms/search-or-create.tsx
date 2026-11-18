'use client';

import { ComboBox, Description, FieldError, Input, Label, ListBox, Paragraph } from '@heroui/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

/** Long enough that a word being typed is one request. */
const TYPING_PAUSE_MS = 250;

export type SearchOption = { id: string; name: string; detail?: string };

export type SearchOrCreateProps = {
  label: string;
  description?: ReactNode;
  placeholder?: string;
  /** What is typed, which is kept as a new name when nothing is picked. */
  text: string;
  onTextChange: (text: string) => void;
  onPick: (option: SearchOption) => void;
  /** Asked after each pause in typing. */
  search: (q: string) => Promise<SearchOption[]>;
  isDisabled?: boolean;
  isRequired?: boolean;
  errorMessage?: string;
  /** Shown while nothing Mela knows matches, so an open, empty list still says something. */
  emptyText: string;
};

/**
 * One field that finds what Mela already has as you type, or keeps the words as something new
 * (decision 532). Shared venues and artists are offered, never forced: a name nobody has used is
 * simply kept.
 */
export function SearchOrCreate({
  label,
  description,
  placeholder,
  text,
  onTextChange,
  onPick,
  search,
  isDisabled,
  isRequired,
  errorMessage,
  emptyText,
}: SearchOrCreateProps) {
  const [options, setOptions] = useState<SearchOption[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );

  return (
    // Open while typing even before results arrive, since they come from the server a beat later.
    <ComboBox
      allowsCustomValue
      allowsEmptyCollection
      fullWidth
      inputValue={text}
      isDisabled={isDisabled}
      isInvalid={errorMessage !== undefined}
      isRequired={isRequired}
      menuTrigger="input"
      validationBehavior="aria"
      onInputChange={(typed) => {
        onTextChange(typed);
        clearTimeout(timer.current);

        if (typed.trim().length < 2) {
          setOptions([]);
          return;
        }

        timer.current = setTimeout(() => {
          void search(typed.trim()).then(setOptions);
        }, TYPING_PAUSE_MS);
      }}
      onChange={(key) => {
        const picked = options.find(({ id }) => id === key);

        if (picked) {
          onPick(picked);
        }
      }}
    >
      <Label>{label}</Label>
      {/* HeroUI's group is an input and its trigger, and hands the trigger what the group needs:
          with the input alone, that reached the DOM as an unknown attribute on every keystroke. */}
      <ComboBox.InputGroup>
        <Input placeholder={placeholder} />
        <ComboBox.Trigger />
      </ComboBox.InputGroup>
      {description !== undefined && <Description>{description}</Description>}
      <FieldError>{errorMessage}</FieldError>
      <ComboBox.Popover>
        <ListBox
          renderEmptyState={() => (
            <Paragraph size="sm" className="px-3 py-2 text-muted">
              {emptyText}
            </Paragraph>
          )}
        >
          {options.map((option) => (
            <ListBox.Item key={option.id} id={option.id} textValue={option.name}>
              <div className="flex flex-col">
                <span>{option.name}</span>
                {option.detail && <span className="text-xs text-muted">{option.detail}</span>}
              </div>
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </ComboBox.Popover>
    </ComboBox>
  );
}
