'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { priceCardControllerCreateAddOn, priceCardControllerUpdateAddOn } from '@mela/api-client';
import {
  ADD_ON_UNITS,
  VENUE_NAME_MAX_LENGTH,
  type CurrencyCode,
  type VenueAddOnInput,
  type VenueAddOnView,
} from '@mela/contracts';
import { currencySymbol } from '@mela/i18n';
import { formatAmount, parseAmount } from '@mela/pricing';
import { FormTextField } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { FormRadioGroup } from '../../shared/forms/form-radio-group';
import { useVenueCall, VenueSheet } from '../../shared/forms/venue-sheet';

type AddOnWords = ReturnType<typeof useTranslations<'venue.addOn'>>;

const addOnFormSchema = (t: AddOnWords) =>
  z.object({
    name: z.string().trim().min(1, t('nameRequired')).max(VENUE_NAME_MAX_LENGTH),
    price: z.string().refine((value) => (parseAmount(value) ?? 0) > 0, t('price')),
    per: z.enum(ADD_ON_UNITS),
  });

type AddOnValues = z.infer<ReturnType<typeof addOnFormSchema>>;

export type AddOnSheetProps = {
  organizationId: string;
  currency: CurrencyCode;
  item: VenueAddOnView | undefined;
  onClose: () => void;
};

/** Something sold beside the hall and the food: once for the booking, or for every plate. */
export function AddOnSheet({ organizationId, currency, item, onClose }: AddOnSheetProps) {
  const t = useTranslations('venue.addOn');
  const call = useVenueCall();
  const form = useForm<AddOnValues>({
    resolver: zodResolver(addOnFormSchema(t)),
    defaultValues: {
      name: item?.name ?? '',
      price: item ? formatAmount(item.priceMinor) : '',
      per: item?.per ?? 'BOOKING',
    },
    mode: 'onTouched',
  });

  function send({ name, price, per }: AddOnValues) {
    const body = { name, priceMinor: parseAmount(price) ?? 0, per } satisfies VenueAddOnInput;

    return call(() =>
      item
        ? priceCardControllerUpdateAddOn({
            client: browserApi,
            path: { orgId: organizationId, addOnId: item.id },
            body,
          })
        : priceCardControllerCreateAddOn({
            client: browserApi,
            path: { orgId: organizationId },
            body,
          }),
    );
  }

  return (
    <VenueSheet form={form} isNew={!item} send={send} words={t} onClose={onClose}>
      <FormTextField
        control={form.control}
        description={t('nameHint')}
        label={t('name')}
        name="name"
      />
      <FormTextField
        control={form.control}
        inputMode="decimal"
        label={t('priceLabel', { symbol: currencySymbol(currency) })}
        name="price"
      />
      <FormRadioGroup
        control={form.control}
        label={t('per')}
        name="per"
        options={ADD_ON_UNITS.map((unit) => ({ value: unit, label: t(`units.${unit}`) }))}
        orientation="horizontal"
      />
    </VenueSheet>
  );
}
