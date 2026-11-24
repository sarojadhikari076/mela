import { zodResolver } from '@hookform/resolvers/zod';
import {
  MAX_HALL_CAPACITY,
  VENUE_NAME_MAX_LENGTH,
  type CurrencyCode,
  type HallInput,
  type HallView,
  type ShiftView,
} from '@mela/contracts';
import { currencySymbol } from '@mela/i18n';
import { parseAmount } from '@mela/pricing';
import { useState } from 'react';
import { useForm, type Control } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import { amountText } from '../../shared/amount-text';
import { ChoicesField } from '../../shared/choices-field';
import { useDiscardGuard } from '../../shared/discard-guard';
import { FormField, FormGroup, Notice } from '../../shared/form-parts';

import { FormButtons, FormNote, FormProblem } from './venue-form-parts';

type HallWords = ReturnType<typeof useTranslations<'venue.hall'>>;

const WHOLE = /^\d{1,5}$/;

const hallFormSchema = (t: HallWords) => {
  const capacity = z
    .string()
    .regex(WHOLE, t('wholeNumber'))
    .refine((value) => Number(value) <= MAX_HALL_CAPACITY, t('tooMany'));

  return z.object({
    name: z.string().trim().min(1, t('nameRequired')).max(VENUE_NAME_MAX_LENGTH),
    seated: capacity,
    floating: capacity,
    partIds: z.array(z.string()).refine((ids) => ids.length !== 1, t('twoOrMore')),
    /** One a shift, in the shifts' order; empty means the hall isn't let on its own then. */
    rents: z.array(
      z.string().refine((value) => value.trim() === '' || parseAmount(value) !== null, t('amount')),
    ),
  });
};

type HallValues = z.infer<ReturnType<typeof hallFormSchema>>;

/** The form's text back to what the API takes, a rent for each shift that has one. */
function hallBody(values: HallValues, shifts: readonly ShiftView[]): HallInput {
  return {
    name: values.name.trim(),
    seatedCapacity: Number(values.seated),
    floatingCapacity: Number(values.floating),
    partIds: values.partIds,
    rents: shifts.flatMap(({ id }, index) => {
      const amountMinor = parseAmount(values.rents[index] ?? '');

      return amountMinor === null ? [] : [{ shiftId: id, amountMinor }];
    }),
  };
}

export type HallFormProps = {
  currency: CurrencyCode;
  halls: readonly HallView[];
  shifts: readonly ShiftView[];
  /** Undefined for a new hall. */
  hall: HallView | undefined;
  /** Null once saved, else why not. */
  onSave: (body: HallInput) => Promise<string | null>;
  onRemove?: () => void;
};

type RentsProps = { control: Control<HallValues>; shifts: readonly ShiftView[]; symbol: string };

/** The hall's rent for each shift, let without food; an empty one isn't let alone then. */
function Rents({ control, shifts, symbol }: RentsProps) {
  const t = useTranslations('venue.hall');

  return (
    <FormGroup footer={t('rentHint')} title={t('rents')}>
      {shifts.map(({ id, name }, index) => (
        <FormField
          control={control}
          key={id}
          kind="amount"
          label={name}
          name={`rents.${index}`}
          prefix={symbol}
        />
      ))}
    </FormGroup>
  );
}

/** A hall's fields as text, or empty for a new one, with a rent field for each shift. */
function hallValuesOf(hall: HallView | undefined, shifts: readonly ShiftView[]): HallValues {
  if (hall === undefined) {
    return { name: '', seated: '', floating: '', partIds: [], rents: shifts.map(() => '') };
  }

  return {
    name: hall.name,
    seated: String(hall.seatedCapacity),
    floating: String(hall.floatingCapacity),
    partIds: hall.partIds,
    rents: shifts.map(({ id }) => {
      const rent = hall.rents.find(({ shiftId }) => shiftId === id);

      return rent ? amountText(rent.amountMinor) : '';
    }),
  };
}

type PartsProps = {
  control: Control<HallValues>;
  hall: HallView | undefined;
  halls: readonly HallView[];
  error: string | undefined;
};

/**
 * The halls a combined one joins, ticked from the single halls: never another combined one, and
 * none for a hall that is itself a part of one (decision 662). With fewer than two, nothing to join.
 */
function Parts({ control, hall, halls, error }: PartsProps) {
  const t = useTranslations('venue.hall');
  const words = useTranslations('venueApp');
  const isPart = hall !== undefined && halls.some(({ partIds }) => partIds.includes(hall.id));
  const singles = halls.filter(({ id, partIds }) => partIds.length === 0 && id !== hall?.id);

  if (isPart || singles.length < 2) {
    return null;
  }

  return (
    <FormGroup footer={error === undefined ? undefined : <FormProblem>{error}</FormProblem>}>
      <ChoicesField
        control={control}
        description={`${t('partsHint')} ${words('partsNone')}`}
        label={t('parts')}
        name="partIds"
        options={singles.map(({ id, name }) => ({ value: id, label: name }))}
      />
    </FormGroup>
  );
}

/**
 * A hall (decision 1020), as the dashboard's: its name, how many it seats and how many stand, the
 * halls it joins if it is a combined one, and its rent for each shift. Only single halls are offered
 * as parts, and a hall that is itself a part is offered none (decision 662). Its sizes, its parts
 * and its rents are three cards of rows (decision 1080).
 */
export function HallForm({ currency, halls, shifts, hall, onSave, onRemove }: HallFormProps) {
  const t = useTranslations('venue.hall');
  const words = useTranslations('venueApp');
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<HallValues>({
    resolver: zodResolver(hallFormSchema(t)),
    defaultValues: hallValuesOf(hall, shifts),
  });
  useDiscardGuard(formState);
  const submit = handleSubmit(async (values) => {
    setProblem(null);
    setProblem(await onSave(hallBody(values, shifts)));
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup>
        <FormField
          autoFocus={hall === undefined}
          control={control}
          kind="itemName"
          label={t('name')}
          name="name"
        />
        <FormField control={control} kind="count" label={t('seated')} name="seated" />
        <FormField control={control} kind="count" label={t('floating')} name="floating" />
      </FormGroup>
      <Parts
        control={control}
        error={formState.errors.partIds?.message}
        hall={hall}
        halls={halls}
      />
      {shifts.length > 0 ? (
        <Rents control={control} shifts={shifts} symbol={currencySymbol(currency)} />
      ) : (
        <FormNote>{words('rentsNone')}</FormNote>
      )}
      <FormButtons
        isBusy={formState.isSubmitting}
        onRemove={onRemove}
        onSave={() => {
          void submit();
        }}
        saveLabel={hall === undefined ? t('add') : t('save')}
      />
    </View>
  );
}
