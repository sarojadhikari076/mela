import { Text } from '@mela/native/text';
import { cn, Select } from 'heroui-native';
import { Keyboard, View } from 'react-native';

export type Choice = {
  id: string;
  name: string;
  /** Under its name, such as what it adds to the price. */
  detail?: string;
  isAvailable: boolean;
};

/** The words a select needs from the screen's language: HeroUI draws its list in a portal. */
export type ChoiceWords = {
  /** In the field before anything is chosen. */
  placeholder: string;
  /** The first item of an optional single choice, which clears it. */
  none: string;
  /** "Wheelchair space and 1 more", for a field holding several. */
  more: (first: string, others: number) => string;
  soldOut: string;
};

type ChoiceSelectProps = {
  label: string;
  choices: readonly Choice[];
  selected: readonly string[];
  isMultiple: boolean;
  isRequired: boolean;
  isInvalid: boolean;
  words: ChoiceWords;
  onChange: (ids: string[]) => void;
  /** On a card, the field takes the page's ground to stand out from it; on the page, the card's. */
  isOnCard?: boolean;
};

/** More than this and the list opens as a dialog over the screen rather than a menu by the field. */
const MENU_MOST = 7;

/** What the field says it holds: the one choice, the first and how many more, or the placeholder. */
function summaryOf(choices: readonly Choice[], selected: readonly string[], words: ChoiceWords) {
  const names = choices.filter(({ id }) => selected.includes(id)).map(({ name }) => name);
  const [first] = names;

  if (first === undefined) {
    return null;
  }

  return names.length === 1 ? first : words.more(first, names.length - 1);
}

type ChoiceItemsProps = { choices: readonly Choice[]; isMultiple: boolean; soldOut: string };

/** Each choice in the list, ticked once chosen, with what it costs more or that it's gone. */
function ChoiceItems({ choices, isMultiple, soldOut }: ChoiceItemsProps) {
  return choices.map((choice) => (
    <Select.Item
      // Several stay open to tick another; one closes as it's chosen.
      closeOnPress={!isMultiple}
      disabled={!choice.isAvailable}
      key={choice.id}
      label={choice.name}
      value={choice.id}
    >
      <View className="flex-1">
        <Select.ItemLabel />
        {(choice.detail !== undefined || !choice.isAvailable) && (
          <Select.ItemDescription>
            {choice.isAvailable ? choice.detail : soldOut}
          </Select.ItemDescription>
        )}
      </View>
      <Select.ItemIndicator />
    </Select.Item>
  ));
}

type ChoiceTriggerProps = {
  label: string;
  summary: string | null;
  placeholder: string;
  isInvalid: boolean;
  isOnCard: boolean;
};

/** The field: what's chosen, or the placeholder, and the chevron that says it opens. */
function ChoiceTrigger({ label, summary, placeholder, isInvalid, isOnCard }: ChoiceTriggerProps) {
  return (
    <Select.Trigger
      accessibilityLabel={label}
      accessibilityValue={{ text: summary ?? placeholder }}
      // A field stands out from what it sits on: the page's ground on a card, a card's on the page.
      className={cn(isOnCard ? 'bg-background' : 'bg-surface', isInvalid && 'border-danger')}
    >
      <Text
        className={cn('flex-1 text-base', summary === null ? 'text-muted' : 'text-foreground')}
        numberOfLines={1}
      >
        {summary ?? placeholder}
      </Text>
      <Select.TriggerIndicator />
    </Select.Trigger>
  );
}

/**
 * A question's choices as one field (decision 1039), as iOS's own forms ask them: it says what's
 * chosen, and opens a list with a tick beside each choice, one or several. A long list opens over
 * the screen. A choice that costs more says so under it; a sold-out one is there, but can't be had.
 */
export function ChoiceSelect({
  label,
  choices,
  selected,
  isMultiple,
  isRequired,
  isInvalid,
  words,
  onChange,
  isOnCard = false,
}: ChoiceSelectProps) {
  const summary = summaryOf(choices, selected, words);
  const isLong = choices.length > MENU_MOST;
  const asOption = ({ id, name }: Choice) => ({ value: id, label: name });
  const items = [
    ...(!isMultiple && !isRequired ? [{ id: '', name: words.none, isAvailable: true }] : []),
    ...choices,
  ];
  const list = <ChoiceItems choices={items} isMultiple={isMultiple} soldOut={words.soldOut} />;
  const content = isLong ? (
    <Select.Content presentation="dialog">
      <Select.ListLabel>{label}</Select.ListLabel>
      {list}
    </Select.Content>
  ) : (
    <Select.Content presentation="popover" width="trigger">
      {list}
    </Select.Content>
  );
  const trigger = (
    <ChoiceTrigger
      label={label}
      isInvalid={isInvalid}
      isOnCard={isOnCard}
      summary={summary}
      placeholder={words.placeholder}
    />
  );
  const onOpenChange = (isOpen: boolean) => {
    if (isOpen) {
      Keyboard.dismiss();
    }
  };

  return isMultiple ? (
    <Select
      onOpenChange={onOpenChange}
      onValueChange={(options) => {
        onChange(options.flatMap((option) => (option === undefined ? [] : [option.value])));
      }}
      presentation={isLong ? 'dialog' : 'popover'}
      selectionMode="multiple"
      value={choices.filter(({ id }) => selected.includes(id)).map(asOption)}
    >
      {trigger}
      <Select.Portal>
        <Select.Overlay />
        {content}
      </Select.Portal>
    </Select>
  ) : (
    <Select
      onOpenChange={onOpenChange}
      onValueChange={(option) => {
        onChange(option === undefined || option.value === '' ? [] : [option.value]);
      }}
      presentation={isLong ? 'dialog' : 'popover'}
      value={choices.filter(({ id }) => selected.includes(id)).map(asOption)[0]}
    >
      {trigger}
      <Select.Portal>
        <Select.Overlay />
        {content}
      </Select.Portal>
    </Select>
  );
}
