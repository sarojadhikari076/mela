import {
  adDayOf,
  bikramSambatMonth,
  bikramSambatMonthDays,
  bikramSambatOfDate,
  dateInNepal,
} from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Icon } from '@mela/native/ui/icon';
import { Select } from 'heroui-native';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { useFunctionWords } from '../../shared/family/function-words';

/** How far back a family notes what it gave: this year and the two before, in Bikram Sambat. */
const YEARS_BACK = 2;

type Choice = { value: string; label: string };

type PartProps = {
  label: string;
  value: Choice;
  choices: readonly Choice[];
  onChange: (value: number) => void;
};

/** A change to one part of the date; the others stay as they are. */
type DateParts = { year?: number; month?: number; day?: number };

/** One part of the date, a tap from its list. */
function Part({ label, value, choices, onChange }: PartProps) {
  return (
    <Select
      onValueChange={(option) => {
        if (option) {
          onChange(Number(option.value));
        }
      }}
      value={value}
    >
      <Select.Trigger
        accessibilityLabel={`${label}: ${value.label}`}
        className="flex-1"
        variant="default"
      >
        <View className="flex-row items-center justify-between gap-1">
          <Text className="text-base text-foreground" numberOfLines={1}>
            {value.label}
          </Text>
          <Icon name="chevronDown" size={11} tone="muted" weight="bold" />
        </View>
      </Select.Trigger>
      <Select.Portal>
        <Select.Overlay />
        <Select.Content placement="bottom" presentation="popover" width={200}>
          {choices.map((choice) => (
            <Select.Item key={choice.value} label={choice.label} value={choice.value} />
          ))}
        </Select.Content>
      </Select.Portal>
    </Select>
  );
}

type BsDateFieldProps = {
  label: string;
  /** The AD calendar day, as the API takes it. */
  value: string;
  onChange: (adDay: string) => void;
};

/**
 * A day as a Nepali family dates a gift: its Bikram Sambat day, month and year, each a tap from
 * its list, with the AD day it is written under them. The API keeps the AD day; nobody here
 * has to work it out.
 */
export function BsDateField({ label, value, onChange }: BsDateFieldProps) {
  const t = useTranslations('gifts.given');
  const words = useFunctionWords();
  const today = bikramSambatOfDate(dateInNepal(new Date()));
  const chosen = bikramSambatOfDate(value) ?? today ?? { year: 2083, month: 1, day: 1 };
  const thisYear = today?.year ?? chosen.year;
  const days = bikramSambatMonthDays(chosen.year, chosen.month).length;
  const set = (next: DateParts) => {
    const year = next.year ?? chosen.year;
    const month = next.month ?? chosen.month;
    const most = bikramSambatMonthDays(year, month).length;
    const ad = adDayOf({ year, month, day: Math.min(next.day ?? chosen.day, most) });

    if (ad !== null) {
      onChange(ad);
    }
  };
  const number = (each: number): Choice => ({
    value: String(each),
    label: words.digits(String(each)),
  });

  return (
    <View className="gap-2">
      <Text className="text-base font-medium text-foreground">{label}</Text>
      <View className="flex-row gap-2">
        <Part
          choices={Array.from({ length: days }, (_, index) => number(index + 1))}
          label={t('day')}
          onChange={(day) => {
            set({ day });
          }}
          value={number(chosen.day)}
        />
        <Part
          choices={Array.from({ length: 12 }, (_, index) => ({
            value: String(index + 1),
            label: bikramSambatMonth(index + 1, words.language),
          }))}
          label={t('month')}
          onChange={(month) => {
            set({ month });
          }}
          value={{
            value: String(chosen.month),
            label: bikramSambatMonth(chosen.month, words.language),
          }}
        />
        <Part
          choices={Array.from({ length: YEARS_BACK + 1 }, (_, index) => number(thisYear - index))}
          label={t('year')}
          onChange={(year) => {
            set({ year });
          }}
          value={number(chosen.year)}
        />
      </View>
      <Text className="text-sm text-muted">{words.ad(value)}</Text>
    </View>
  );
}
