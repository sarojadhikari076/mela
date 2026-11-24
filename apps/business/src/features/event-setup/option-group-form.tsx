import {
  OPTION_GROUP_SCOPES,
  OPTION_GROUP_TYPES,
  optionGroupInputSchema,
  type CurrencyCode,
  type OptionGroupView,
} from '@mela/contracts';
import { currencySymbol } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { FormGroup, SwitchRow } from '@mela/native/ui/form-group';
import { Icon } from '@mela/native/ui/icon';
import { parseAmount } from '@mela/pricing';
import { Button, Card, PressableFeedback } from 'heroui-native';
import { useState } from 'react';
import { useController, useFieldArray, useForm, useWatch, type Control } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';
import type { z } from 'zod';

import { amountText, countOf } from '../../shared/amount-text';
import { useDiscardGuard } from '../../shared/discard-guard';
import { ChoiceField, FormField, Notice } from '../../shared/form-parts';

export type OptionGroupInput = z.output<typeof optionGroupInputSchema>;

type ChoiceValues = { id: string | null; name: string; extra: string; stock: string };

type GroupValues = {
  name: string;
  description: string;
  type: OptionGroupInput['type'];
  scope: OptionGroupInput['scope'];
  isRequired: boolean;
  isSensitive: boolean;
  choices: ChoiceValues[];
};

export type OptionGroupFormProps = {
  /** The option to change, or undefined for a new one. */
  group: OptionGroupView | undefined;
  currency: CurrencyCode;
  /** Null once saved. */
  onSave: (input: OptionGroupInput) => Promise<string | null>;
};

/** A new option starts as one choice, asked once per ticket, as on the dashboard. */
const NEW_GROUP: GroupValues = {
  name: '',
  description: '',
  type: 'SINGLE_CHOICE',
  scope: 'PER_ITEM',
  isRequired: false,
  isSensitive: false,
  choices: [],
};

const valuesOf = (group: OptionGroupView | undefined): GroupValues =>
  group === undefined
    ? NEW_GROUP
    : {
        name: group.name,
        description: group.description,
        type: group.type,
        scope: group.scope,
        isRequired: group.isRequired,
        isSensitive: group.isSensitive,
        choices: group.choices.map((choice) => ({
          id: choice.id,
          name: choice.name,
          extra:
            choice.priceChange.amountMinor === 0 ? '' : amountText(choice.priceChange.amountMinor),
          stock: choice.stock === null ? '' : String(choice.stock.capacity),
        })),
      };

type SwitchLineProps = { control: Control<GroupValues>; name: 'isRequired' | 'isSensitive' };

/** A yes or no on a row of the group, with what it means under its label. */
function SwitchLine({ control, name }: SwitchLineProps) {
  const t = useTranslations('options.drawer');
  const { field } = useController({ control, name });
  const isRequired = name === 'isRequired';

  return (
    <SwitchRow
      description={isRequired ? t('requiredHint') : t('sensitiveHint')}
      label={isRequired ? t('required') : t('sensitive')}
      onChange={field.onChange}
      value={field.value}
    />
  );
}

type ChoicesProps = { control: Control<GroupValues>; currency: CurrencyCode };

/** The columns' widths, shared by the heading and each row so they line up. */
const COLUMNS = { name: 'flex-1', extra: 'w-24', stock: 'w-20', remove: 'w-10' } as const;

/**
 * Each choice on one line (decision 1023): its name, what it adds to the price and its stock under
 * one heading, as a sheet of sizes reads, with a way to take it off. Three labelled fields a
 * choice made a six-size T-shirt option eighteen fields long. Its card is laid out as a group's
 * (decision 1080), but its fields keep their own boxes: they sit side by side, not as rows.
 */
function Choices({ control, currency }: ChoicesProps) {
  const t = useTranslations('options.choices');
  const { fields, append, remove } = useFieldArray({ control, name: 'choices' });
  const symbol = currencySymbol(currency);

  return (
    <View className="gap-1.5">
      <Text accessibilityRole="header" className="px-1 text-sm font-semibold text-muted">
        {t('title')}
      </Text>
      <Card className="gap-3 p-3">
        {fields.length > 0 && (
          <View className="flex-row gap-2" importantForAccessibility="no-hide-descendants">
            <Text className={`${COLUMNS.name} text-sm text-muted`}>{t('choice')}</Text>
            <Text className={`${COLUMNS.extra} text-sm text-muted`}>
              {t('extraCost', { symbol })}
            </Text>
            <Text className={`${COLUMNS.stock} text-sm text-muted`}>{t('stock')}</Text>
            <View className={COLUMNS.remove} />
          </View>
        )}
        {fields.map((field, index) => {
          const which = t('group', { index: index + 1 });

          return (
            <View className="flex-row items-start gap-2" key={field.id}>
              <View className={COLUMNS.name}>
                <FormField
                  control={control}
                  isLabelHidden
                  kind="itemName"
                  label={which}
                  name={`choices.${index}.name`}
                />
              </View>
              <View className={COLUMNS.extra}>
                <FormField
                  control={control}
                  isLabelHidden
                  kind="amount"
                  label={`${which}, ${t('extraCost', { symbol })}`}
                  name={`choices.${index}.extra`}
                  placeholder="0"
                />
              </View>
              <View className={COLUMNS.stock}>
                <FormField
                  control={control}
                  isLabelHidden
                  kind="count"
                  label={`${which}, ${t('stock')}`}
                  name={`choices.${index}.stock`}
                  placeholder="∞"
                />
              </View>
              <PressableFeedback
                accessibilityLabel={t('remove', { index: index + 1 })}
                accessibilityRole="button"
                className={`${COLUMNS.remove} h-12 items-center justify-center`}
                onPress={() => {
                  remove(index);
                }}
              >
                <Icon name="minus" size={18} tone="danger" />
              </PressableFeedback>
            </View>
          );
        })}
        <Button
          className="self-start"
          onPress={() => {
            append({ id: null, name: '', extra: '', stock: '' });
          }}
          size="sm"
          variant="secondary"
        >
          <Icon name="add" size={15} tone="accent-soft-foreground" />
          <Button.Label>{t('add')}</Button.Label>
        </Button>
      </Card>
      <Text className="px-1 text-sm text-muted">{`${t('hint')} ${t('noLimit')}.`}</Text>
    </View>
  );
}

type AnswerPartProps = { control: Control<GroupValues> };

/**
 * How it's answered and how often, and whether it's required or health data: one group of four
 * rows (decision 1080), the two answers' explanations under the card.
 */
function AnswerPart({ control }: AnswerPartProps) {
  const t = useTranslations('options.drawer');
  const labels = useTranslations('ticketLabels');
  const type = useWatch({ control, name: 'type' });
  const scope = useWatch({ control, name: 'scope' });

  return (
    <FormGroup
      footer={`${labels(`optionType.${type}`)} ${labels(`optionScope.${scope}`)}`}
      title={t('answered')}
    >
      <ChoiceField
        control={control}
        label={t('answer')}
        name="type"
        options={OPTION_GROUP_TYPES.map((value) => ({
          value,
          label: labels(`optionTypeBadge.${value}`),
        }))}
      />
      <ChoiceField
        control={control}
        label={t('ask')}
        name="scope"
        options={OPTION_GROUP_SCOPES.map((value) => ({
          value,
          label: labels(`optionScopeBadge.${value}`),
        }))}
      />
      <SwitchLine control={control} name="isRequired" />
      <SwitchLine control={control} name="isSensitive" />
    </FormGroup>
  );
}

/** The form's values as the API's input, checked by its own rules. */
function inputOf(values: GroupValues, currency: CurrencyCode) {
  return optionGroupInputSchema.safeParse({
    name: values.name,
    description: values.description,
    type: values.type,
    scope: values.scope,
    isRequired: values.isRequired,
    isSensitive: values.isSensitive,
    choices:
      values.type === 'TEXT'
        ? []
        : values.choices.map(({ id, name, extra, stock }) => ({
            id,
            name,
            priceChangeMinor: extra.trim() === '' ? 0 : (parseAmount(extra) ?? -1),
            currency,
            capacity: countOf(stock),
          })),
  });
}

/**
 * An option (decision 1023), the web's option drawer on a phone: what's asked, how it's answered
 * and how often, whether it's required or health data, and its choices, each with an extra cost
 * and stock. The API's own rules check it.
 */
export function OptionGroupForm({ group, currency, onSave }: OptionGroupFormProps) {
  const t = useTranslations('options.drawer');
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState, setError } = useForm<GroupValues>({
    defaultValues: valuesOf(group),
  });
  useDiscardGuard(formState);
  const type = useWatch({ control, name: 'type' });
  const submit = handleSubmit(async (values) => {
    setProblem(null);

    const parsed = inputOf(values, currency);

    if (!parsed.success) {
      const [first] = parsed.error.issues;

      if (first?.path[0] === 'name') {
        setError('name', { message: first.message });
      } else {
        setProblem(first?.message ?? t('checkFields'));
      }

      return;
    }

    setProblem(await onSave(parsed.data));
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup footer={t('nameHint')} title={t('asking')}>
        <FormField
          autoFocus={group === undefined}
          control={control}
          kind="itemName"
          label={t('name')}
          name="name"
        />
        <FormField control={control} kind="note" label={t('description')} name="description" />
      </FormGroup>
      <AnswerPart control={control} />
      {type !== 'TEXT' && <Choices control={control} currency={currency} />}
      <Button
        isDisabled={formState.isSubmitting || (group !== undefined && !formState.isDirty)}
        onPress={() => {
          void submit();
        }}
      >
        {group ? t('saveChanges') : t('addOption')}
      </Button>
    </View>
  );
}
