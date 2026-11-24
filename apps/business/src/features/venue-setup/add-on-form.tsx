import { zodResolver } from '@hookform/resolvers/zod';
import {
  ADD_ON_UNITS,
  VENUE_NAME_MAX_LENGTH,
  type CurrencyCode,
  type VenueAddOnInput,
  type VenueAddOnView,
} from '@mela/contracts';
import { currencySymbol } from '@mela/i18n';
import { parseAmount } from '@mela/pricing';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import { amountText } from '../../shared/amount-text';
import { useDiscardGuard } from '../../shared/discard-guard';
import { ChoiceField, FormField, FormGroup, Notice } from '../../shared/form-parts';

import { FormButtons } from './venue-form-parts';

type AddOnWords = ReturnType<typeof useTranslations<'venue.addOn'>>;

const addOnFormSchema = (t: AddOnWords) =>
  z.object({
    name: z.string().trim().min(1, t('nameRequired')).max(VENUE_NAME_MAX_LENGTH),
    price: z.string().refine((value) => (parseAmount(value) ?? 0) > 0, t('price')),
    per: z.enum(ADD_ON_UNITS),
  });

type AddOnValues = z.infer<ReturnType<typeof addOnFormSchema>>;

export type AddOnFormProps = {
  currency: CurrencyCode;
  /** Undefined for a new add-on. */
  item: VenueAddOnView | undefined;
  /** Null once saved, else why not. */
  onSave: (body: VenueAddOnInput) => Promise<string | null>;
  onRemove?: () => void;
};

/**
 * Something sold beside the hall and the food (decision 1020), such as stage decoration: its name,
 * its price in the venue's currency, and whether it's charged once a booking or for every plate,
 * as rows of one card (decision 1080).
 */
export function AddOnForm({ currency, item, onSave, onRemove }: AddOnFormProps) {
  const t = useTranslations('venue.addOn');
  const words = useTranslations('venueApp');
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<AddOnValues>({
    resolver: zodResolver(addOnFormSchema(t)),
    defaultValues: {
      name: item?.name ?? '',
      price: item ? amountText(item.priceMinor) : '',
      per: item?.per ?? 'BOOKING',
    },
  });
  useDiscardGuard(formState);
  const submit = handleSubmit(async ({ name, price, per }) => {
    setProblem(null);
    setProblem(await onSave({ name, priceMinor: parseAmount(price) ?? 0, per }));
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup>
        <FormField
          autoFocus={item === undefined}
          control={control}
          description={t('nameHint')}
          kind="itemName"
          label={t('name')}
          name="name"
        />
        <FormField
          control={control}
          kind="amount"
          label={words('price')}
          name="price"
          prefix={currencySymbol(currency)}
        />
        <ChoiceField
          control={control}
          label={t('per')}
          name="per"
          options={ADD_ON_UNITS.map((unit) => ({ value: unit, label: t(`units.${unit}`) }))}
        />
      </FormGroup>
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
