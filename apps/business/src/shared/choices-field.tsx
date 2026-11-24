import { Text } from '@mela/native/text';
import { useIsInFormGroup, ValueRow } from '@mela/native/ui/form-group';
import { Icon } from '@mela/native/ui/icon';
import { ListSearch } from '@mela/native/ui/paged-list';
import { PickerSheet, type PickerSheetRef } from '@mela/native/ui/picker-sheet';
import { ListRow, PlainRows } from '@mela/native/ui/row';
import { BottomSheet, Description, Label, LinkButton, Separator } from 'heroui-native';
import { Fragment, useRef, useState, type ReactNode } from 'react';
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { Keyboard, Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';
import { useTranslations } from 'use-intl';

type Option = { value: string; label: string };

type ChoicesFieldProps<Values extends FieldValues, Output> = {
  control: Control<Values, unknown, Output>;
  name: FieldPath<Values>;
  label: string;
  /** Under the field: what choosing changes, or what choosing none means. */
  description?: string;
  options: readonly Option[];
  /** What the field says with nothing chosen, such as "Every ticket"; "None" otherwise. */
  noneLabel?: string;
};

/** Past this many, the sheet has a search and scrolls, rather than fitting what it holds. */
const SEARCH_FROM = 8;

/** "Weekend Pass", "Weekend Pass, VIP", or "Weekend Pass and 3 more". */
function useSummary(chosen: readonly Option[], noneLabel: string | undefined): string {
  const t = useTranslations('picker');
  const [first, second] = chosen;

  if (first === undefined) {
    return noneLabel ?? t('nothing');
  }

  if (chosen.length <= 2) {
    return [first.label, second?.label].filter(Boolean).join(', ');
  }

  return t('andMore', { first: first.label, count: chosen.length - 1 });
}

/**
 * Several answers from a list that grows with the event (decision 1080), as a picker field: the
 * field says what's chosen in a line ("Weekend Pass and 3 more"), and opens a sheet to tick them,
 * with a search past eight, so a hundred tickets never push the form about. Ticks land as they're
 * made; Done closes, Clear empties. The field holds the chosen values, in the options' order.
 */
export function ChoicesField<Values extends FieldValues, Output>({
  control,
  name,
  label,
  description,
  options,
  noneLabel,
}: ChoicesFieldProps<Values, Output>) {
  const isInGroup = useIsInFormGroup();
  const sheet = useRef<PickerSheetRef>(null);
  const {
    field: { value, onChange },
  } = useController({ control, name });
  const values: readonly string[] = Array.isArray(value) ? value : [];
  const chosen = options.filter((option) => values.includes(option.value));
  const summary = useSummary(chosen, noneLabel);
  const open = () => {
    Keyboard.dismiss();
    void sheet.current?.present();
  };
  return (
    <>
      {isInGroup ? (
        <ValueRow
          description={description}
          isEmpty={chosen.length === 0}
          label={label}
          onPress={open}
          value={summary}
        />
      ) : (
        <FieldTrigger
          description={description}
          isEmpty={chosen.length === 0}
          label={label}
          onPress={open}
          summary={summary}
        />
      )}
      <ChoicesSheet
        label={label}
        onChange={onChange}
        options={options}
        ref={sheet}
        values={values}
      />
    </>
  );
}

type ChoicesSheetProps = {
  ref: React.Ref<PickerSheetRef>;
  label: string;
  options: readonly Option[];
  values: readonly string[];
  onChange: (values: string[]) => void;
};

/** The sheet the answers are ticked in: Clear and Done in its bar, a search past eight. */
function ChoicesSheet({ ref, label, options, values, onChange }: ChoicesSheetProps) {
  const t = useTranslations('picker');
  const scroll = useRef<ScrollViewInstance>(null);
  const [query, setQuery] = useState('');
  const isLong = options.length > SEARCH_FROM;
  const needle = query.trim().toLocaleLowerCase();
  const found =
    needle === ''
      ? options
      : options.filter((option) => option.label.toLocaleLowerCase().includes(needle));
  const toggle = (picked: string) => {
    const isOn = values.includes(picked);

    onChange(
      options
        .filter((each) => (each.value === picked ? !isOn : values.includes(each.value)))
        .map((each) => each.value),
    );
  };
  const rows = (
    <PlainRows>
      {found.length === 0 ? (
        <Text className="px-5 py-4 text-sm text-muted">{t('none')}</Text>
      ) : (
        found.map((option, index) => (
          <Fragment key={option.value}>
            {index > 0 && <Separator className="ml-5" />}
            <ListRow
              isSelected={values.includes(option.value)}
              onPress={() => {
                toggle(option.value);
              }}
              title={option.label}
              trailing={
                values.includes(option.value) ? (
                  <Icon name="check" size={17} tone="accent" weight="semibold" />
                ) : undefined
              }
            />
          </Fragment>
        ))
      )}
    </PlainRows>
  );
  return (
    <PickerSheet
      action={
        values.length > 0 ? (
          <LinkButton
            onPress={() => {
              onChange([]);
            }}
          >
            <LinkButton.Label className="text-base text-accent">{t('clear')}</LinkButton.Label>
          </LinkButton>
        ) : undefined
      }
      doneLabel={t('done')}
      onDismiss={() => {
        setQuery('');
      }}
      ref={ref}
      scrollableRef={isLong ? scroll : undefined}
      title={label}
    >
      {isLong ? (
        <>
          <View className="px-5 pb-2">
            <ListSearch label={t('search')} onChange={setQuery} value={query} />
          </View>
          <BottomSheet.Body className="flex-1">
            <ScrollView keyboardShouldPersistTaps="handled" ref={scroll}>
              {rows}
            </ScrollView>
          </BottomSheet.Body>
        </>
      ) : (
        <View className="pb-4">{rows}</View>
      )}
    </PickerSheet>
  );
}

type FieldTriggerProps = {
  label: string;
  summary: string;
  isEmpty: boolean;
  description: string | undefined;
  onPress: () => void;
};

/** Outside a group: a field like a select's, saying what's chosen, over its explanation. */
function FieldTrigger({
  label,
  summary,
  isEmpty,
  description,
  onPress,
}: FieldTriggerProps): ReactNode {
  return (
    <View className="gap-2">
      <Label>{label}</Label>
      <Pressable
        accessibilityLabel={`${label}, ${summary}`}
        accessibilityRole="button"
        className="select__trigger--variant-default"
        onPress={onPress}
      >
        <Text
          className={
            isEmpty
              ? 'select__value select__value--is-selected-false'
              : 'select__value select__value--is-selected'
          }
          numberOfLines={1}
        >
          {summary}
        </Text>
        <Icon name="chevronUpDown" size={13} tone="muted" weight="semibold" />
      </Pressable>
      {description !== undefined && <Description>{description}</Description>}
    </View>
  );
}
