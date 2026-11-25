import { cn, Description, Label, Select } from 'heroui-native';
import { useRef, useState } from 'react';
import { Keyboard, ScrollView, View, type ScrollViewInstance } from 'react-native';

import { Text } from '../text';

import { useIsInFormGroup } from './form-group';
import { Icon } from './icon';
import { ListSearch } from './paged-list';
import { BLURRED_BACKDROP } from './picker-sheet';

export type SelectOptionItem = { value: string; label: string; description?: string };

/** The field's own words, in the app's language: each app reads them from its messages. */
export type SelectWords = { choose: string; none: string; search: string };

export type SelectFieldProps = {
  words: SelectWords;
  label: string;
  value: string | null;
  options: readonly SelectOptionItem[];
  onChange: (value: string) => void;
  /** Shown before a choice is made. */
  placeholder?: string;
  description?: string;
  isDisabled?: boolean;
};

/**
 * Beyond this many, the choice opens as a sheet that scrolls, with a search over it, rather than a
 * menu by the field: a team of a hundred is found by typing a name, not by scrolling.
 */
const MENU_MOST = 8;

/**
 * One of many answers as a picker field, as iOS and HeroUI pick from a list (decision 1015): a
 * field that says the choice, opening a menu beside it, or a sheet once the list is long, so a
 * list that grows never pushes the form about. A few short answers are pills instead
 * (`ChoiceField` decides).
 */
export function SelectField({
  words,
  label,
  value,
  options,
  onChange,
  placeholder,
  description,
  isDisabled,
}: SelectFieldProps) {
  const isInGroup = useIsInFormGroup();
  const chosen = options.find((option) => option.value === value);
  const isLong = options.length > MENU_MOST;
  const trigger = isInGroup ? (
    <RowTrigger
      chosen={chosen?.label}
      isDisabled={isDisabled === true}
      label={label}
      placeholder={placeholder ?? words.choose}
    />
  ) : (
    <Select.Trigger accessibilityLabel={label}>
      <Select.Value placeholder={placeholder ?? label} />
      <Select.TriggerIndicator />
    </Select.Trigger>
  );

  return (
    <View className={isInGroup ? undefined : 'gap-2'}>
      {!isInGroup && <Label>{label}</Label>}
      <Select
        isDisabled={isDisabled}
        // The keyboard goes as the list opens, and stays away once a choice is made.
        onOpenChange={(isOpen) => {
          if (isOpen) {
            Keyboard.dismiss();
          }
        }}
        onValueChange={(option) => {
          if (option) {
            onChange(option.value);
          }
        }}
        presentation={isLong ? 'bottom-sheet' : 'popover'}
        value={chosen ? { value: chosen.value, label: chosen.label } : undefined}
      >
        {trigger}
        <Select.Portal>
          <Select.Overlay />
          {isLong ? (
            <LongList
              label={label}
              noneLabel={words.none}
              options={options}
              searchLabel={words.search}
            />
          ) : (
            <Select.Content
              align={isInGroup ? 'end' : undefined}
              presentation="popover"
              width={isInGroup ? 'content-fit' : 'trigger'}
            >
              <Items options={options} />
            </Select.Content>
          )}
        </Select.Portal>
      </Select>
      <Note description={description} isInGroup={isInGroup} />
    </View>
  );
}

type RowTriggerProps = {
  label: string;
  chosen: string | undefined;
  placeholder: string;
  isDisabled: boolean;
};

/**
 * The field as a row of its group (decision 1080): the label at the start, the choice at the end
 * in the muted colour with iOS's up-and-down mark for a menu, the menu opening by it.
 */
function RowTrigger({ label, chosen, placeholder, isDisabled }: RowTriggerProps) {
  return (
    <Select.Trigger
      accessibilityLabel={label}
      className={cn('min-h-12 flex-row items-center gap-3 px-4', isDisabled && 'opacity-50')}
      variant="unstyled"
    >
      <Text className="max-w-[48%] shrink-0 py-2 text-base text-foreground" numberOfLines={2}>
        {label}
      </Text>
      <Text
        className={cn(
          'flex-1 text-right text-base',
          chosen === undefined ? 'text-field-placeholder' : 'text-muted',
        )}
        numberOfLines={1}
      >
        {chosen ?? placeholder}
      </Text>
      <Icon name="chevronUpDown" size={13} tone="muted" weight="semibold" />
    </Select.Trigger>
  );
}

type NoteProps = { description: string | undefined; isInGroup: boolean };

/** What the field is for, under its row in a group or under its box elsewhere. */
function Note({ description, isInGroup }: NoteProps) {
  if (description === undefined) {
    return null;
  }

  return isInGroup ? (
    <Text className="-mt-1 px-4 pb-2.5 text-sm text-muted">{description}</Text>
  ) : (
    <Description>{description}</Description>
  );
}

type LongListProps = {
  label: string;
  options: readonly SelectOptionItem[];
  searchLabel: string;
  noneLabel: string;
};

/**
 * A long list as a sheet: its name, a search that narrows it as one types, and the answers in a
 * scroll view the sheet drags with, saying so when nothing matches. Its words come in as props:
 * HeroUI draws a portal at its own provider, above the app's language, so nothing in one may read
 * the app's contexts.
 */
function LongList({ label, options, searchLabel, noneLabel }: LongListProps) {
  const [query, setQuery] = useState('');
  const scrollRef = useRef<ScrollViewInstance>(null);
  const needle = query.trim().toLocaleLowerCase();
  const found =
    needle === ''
      ? options
      : options.filter((option) => option.label.toLocaleLowerCase().includes(needle));

  return (
    <Select.Content
      {...BLURRED_BACKDROP}
      detents={[0.7]}
      presentation="bottom-sheet"
      scrollableRef={scrollRef}
    >
      <View className="gap-3 px-1 pb-2">
        <Select.ListLabel>{label}</Select.ListLabel>
        <ListSearch label={searchLabel} onChange={setQuery} value={query} />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" ref={scrollRef}>
        {found.length === 0 ? (
          <Description className="px-1 py-4">{noneLabel}</Description>
        ) : (
          <Items options={found} />
        )}
      </ScrollView>
    </Select.Content>
  );
}

type ItemsProps = { options: readonly SelectOptionItem[] };

/** Each answer, with a line under it where it has one, ticked once chosen. */
function Items({ options }: ItemsProps) {
  return options.map((option) => (
    <Select.Item key={option.value} label={option.label} value={option.value}>
      <View className="flex-1">
        <Select.ItemLabel />
        {option.description !== undefined && (
          <Select.ItemDescription>{option.description}</Select.ItemDescription>
        )}
      </View>
      <Select.ItemIndicator />
    </Select.Item>
  ));
}
