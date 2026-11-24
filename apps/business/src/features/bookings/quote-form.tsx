import { zodResolver } from '@hookform/resolvers/zod';
import {
  HALL_ONLY,
  quoteFormSchema,
  startingQuote,
  type BookingView,
  type QuoteValues,
  type VenueSetup,
} from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { Button } from 'heroui-native';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { ChoicesField } from '../../shared/choices-field';
import { useDiscardGuard } from '../../shared/discard-guard';
import { ChoiceField, FormField, FormGroup, Notice } from '../../shared/form-parts';

type QuoteFormProps = {
  booking: BookingView;
  setup: VenueSetup;
  /** Null once it's priced and saved, else why not. */
  onSend: (values: QuoteValues) => Promise<string | null>;
};

/**
 * A quote from the price card (doc 22, P1e; decision 998): a package and its plates, or the hall
 * alone, the add-ons and any discount agreed on the phone. The server prices it for the booking's
 * hall, shift and day, with that day's peak rule and the VAT inside, so the form only chooses.
 * One card of rows, the add-ons a picker field however many the card holds (decision 1080).
 */
export function QuoteForm({ booking, setup, onSend }: QuoteFormProps) {
  const t = useTranslations('bookings.quote');
  const slot = useTranslations('slot');
  const schema = useMemo(() => quoteFormSchema(t), [t]);
  const [problem, setProblem] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm({
    resolver: zodResolver(schema),
    defaultValues: startingQuote(booking, setup),
  });
  useDiscardGuard(formState);
  const price = (amountMinor: number) => formatMoney({ amountMinor, currency: setup.currency });
  const submit = handleSubmit(async (values) => {
    setProblem(null);
    setProblem(await onSend(values));
  });

  return (
    <View className="gap-5">
      {problem !== null && <Notice status="danger" title={problem} />}
      <FormGroup footer={t('discountHint')}>
        <ChoiceField
          control={control}
          isOpenEnded
          label={t('package')}
          name="packageId"
          options={[
            ...setup.packages.map(({ id, name, pricePerPlateMinor }) => ({
              value: id,
              label: t('packageOption', { name, price: price(pricePerPlateMinor) }),
            })),
            { value: HALL_ONLY, label: t('hallOnly') },
          ]}
        />
        <FormField control={control} kind="count" label={t('plates')} name="plates" />
        {setup.addOns.length > 0 && (
          <ChoicesField
            control={control}
            label={t('addOns')}
            name="addOnIds"
            noneLabel={t('addOnsNone')}
            options={setup.addOns.map(({ id, name, priceMinor, per }) => ({
              value: id,
              label: `${name} · ${t(per === 'PLATE' ? 'perPlate' : 'perBooking', { price: price(priceMinor) })}`,
            }))}
          />
        )}
        <FormField control={control} kind="count" label={t('discount')} name="discount" />
      </FormGroup>
      <Button
        isDisabled={formState.isSubmitting}
        onPress={() => {
          void submit();
        }}
      >
        {formState.isSubmitting ? slot('sending') : t('make')}
      </Button>
    </View>
  );
}
