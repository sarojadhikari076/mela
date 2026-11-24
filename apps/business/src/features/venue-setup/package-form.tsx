import { zodResolver } from '@hookform/resolvers/zod';
import {
  MAX_MENU_LINES,
  MAX_PLATES,
  MENU_LINE_MAX_LENGTH,
  VENUE_NAME_MAX_LENGTH,
  type CurrencyCode,
  type MenuPackageInput,
  type MenuPackageView,
} from '@mela/contracts';
import { currencySymbol } from '@mela/i18n';
import { parseAmount } from '@mela/pricing';
import { useState } from 'react';
import { useController, useFieldArray, useForm, type Control } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import { amountText } from '../../shared/amount-text';
import { useDiscardGuard } from '../../shared/discard-guard';
import { FormField, FormGroup, Notice, SwitchRow } from '../../shared/form-parts';

import { AddLineButton, FormButtons, LineField } from './venue-form-parts';

type PackageWords = ReturnType<typeof useTranslations<'venue.package'>>;

const packageFormSchema = (t: PackageWords) =>
  z.object({
    name: z.string().trim().min(1, t('nameRequired')).max(VENUE_NAME_MAX_LENGTH),
    price: z.string().refine((value) => (parseAmount(value) ?? 0) > 0, t('price')),
    minimumPlates: z
      .string()
      .regex(/^\d{1,5}$/, t('wholeNumber'))
      .refine((value) => Number(value) <= MAX_PLATES, t('tooMany')),
    includesHall: z.boolean(),
    /** A dish a line, as a palace writes its card; an empty line is dropped as it's saved. */
    menu: z.array(z.object({ line: z.string().max(MENU_LINE_MAX_LENGTH, t('menuLine')) })),
  });

type PackageValues = z.infer<ReturnType<typeof packageFormSchema>>;

/** A Valley palace's usual guarantee, which a first package starts from (doc 22; decision 827). */
const USUAL_MINIMUM_PLATES = 250;

/** The form back to what the API takes: the price in minor units, and the menu's lines that say something. */
const packageBody = (values: PackageValues): MenuPackageInput => ({
  name: values.name.trim(),
  pricePerPlateMinor: parseAmount(values.price) ?? 0,
  minimumPlates: Number(values.minimumPlates),
  includesHall: values.includesHall,
  menu: values.menu.map(({ line }) => line.trim()).filter((line) => line !== ''),
});

const packageValuesOf = (item: MenuPackageView): PackageValues => ({
  name: item.name,
  price: amountText(item.pricePerPlateMinor),
  minimumPlates: String(item.minimumPlates),
  includesHall: item.includesHall,
  menu: item.menu.map((line) => ({ line })),
});

/** A new package, or the venue's first named and over the usual guarantee, the hall included. */
const firstValues = (name: string | null): PackageValues => ({
  name: name ?? '',
  price: '',
  minimumPlates: name === null ? '' : String(USUAL_MINIMUM_PLATES),
  includesHall: true,
  menu: [],
});

export type PackageFormProps = {
  currency: CurrencyCode;
  /** Undefined for a new package. */
  item: MenuPackageView | undefined;
  /** The venue's first package, which starts as "Standard" over 250 plates (spec 2.7). */
  isFirst: boolean;
  /** Null once saved, else why not. */
  onSave: (body: MenuPackageInput) => Promise<string | null>;
  onRemove?: () => void;
};

type MenuProps = { control: Control<PackageValues> };

/**
 * The menu, a dish a line, each with its own minus, and Add a dish under them up to the card's
 * forty, as the rows of one card: a list that grows down the sheet, never a wall of text to edit
 * by the character.
 */
function Menu({ control }: MenuProps) {
  const t = useTranslations('venue.package');
  const words = useTranslations('venueApp');
  const dishes = useFieldArray({ control, name: 'menu' });

  return (
    <FormGroup footer={t('menuHint')} title={t('menu')}>
      {dishes.fields.map((dish, index) => (
        <LineField
          control={control}
          key={dish.id}
          label={words('dish', { number: index + 1 })}
          name={`menu.${index}.line`}
          onRemove={() => {
            dishes.remove(index);
          }}
          removeLabel={words('removeDish', { number: index + 1 })}
        />
      ))}
      {dishes.fields.length < MAX_MENU_LINES && (
        <AddLineButton
          label={words('addDish')}
          onPress={() => {
            dishes.append({ line: '' }, { shouldFocus: true });
          }}
        />
      )}
    </FormGroup>
  );
}

type IncludesHallProps = { control: Control<PackageValues> };

/** Whether the hall comes with the plates, or its rent is added to the quote. */
function IncludesHall({ control }: IncludesHallProps) {
  const t = useTranslations('venue.package');
  const {
    field: { value, onChange },
  } = useController({ control, name: 'includesHall' });

  return (
    <SwitchRow
      description={t('includesHallHint')}
      label={t('includesHall')}
      onChange={onChange}
      value={value}
    />
  );
}

/**
 * A per-plate package (decision 1020): its name, the price a plate over a guaranteed minimum,
 * whether the hall is included, and the menu the kitchen cooks for it: the money on one card and
 * the dishes on another, a row each (decision 1080).
 */
export function PackageForm({ currency, item, isFirst, onSave, onRemove }: PackageFormProps) {
  const t = useTranslations('venue.package');
  const words = useTranslations('venueApp');
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<PackageValues>({
    resolver: zodResolver(packageFormSchema(t)),
    defaultValues: item ? packageValuesOf(item) : firstValues(isFirst ? t('defaultName') : null),
  });
  useDiscardGuard(formState);
  const submit = handleSubmit(async (values) => {
    setProblem(null);
    setProblem(await onSave(packageBody(values)));
  });
  const symbol = currencySymbol(currency);

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup>
        <FormField control={control} kind="itemName" label={t('name')} name="name" />
        <FormField
          control={control}
          kind="amount"
          label={words('pricePerPlate')}
          name="price"
          prefix={symbol}
        />
        <FormField control={control} kind="count" label={t('minimumPlates')} name="minimumPlates" />
        <IncludesHall control={control} />
      </FormGroup>
      <Menu control={control} />
      <FormButtons
        isBusy={formState.isSubmitting}
        onRemove={onRemove}
        onSave={() => {
          void submit();
        }}
        saveLabel={item === undefined ? t('add') : t('save')}
      />
    </View>
  );
}
