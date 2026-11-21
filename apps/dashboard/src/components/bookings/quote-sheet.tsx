'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { bookingQuotesControllerQuote } from '@mela/api-client';
import {
  HALL_ONLY,
  quoteBody,
  quoteFormSchema,
  startingQuote,
  type BookingView,
  type QuoteValues,
  type VenueSetup,
} from '@mela/contracts';
import { toCurrencyCode } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { FormTextField } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { browserApi } from '../../lib/browser/browser-api';
import { FormMultiSelectField } from '../../shared/forms/form-multi-select-field';
import { FormSelectField } from '../../shared/forms/form-select-field';
import { useVenueCall, VenueSheet } from '../../shared/forms/venue-sheet';

import { wordsFrom } from './booking-sheet';

export type QuoteSheetProps = {
  organizationId: string;
  booking: BookingView;
  setup: VenueSetup;
  onClose: () => void;
};

/**
 * A quote from the price card (doc 22, P1e): a package and its plates, or the hall alone, the
 * add-ons and any discount agreed on the phone. The server prices it for the booking's hall, shift
 * and day, with that day's peak rule and the VAT inside, so the sheet only chooses.
 */
export function QuoteSheet({ organizationId, booking, setup, onClose }: QuoteSheetProps) {
  const t = useTranslations('bookings.quote');
  const call = useVenueCall();
  const currency = toCurrencyCode(setup.currency);
  const form = useForm<QuoteValues>({
    resolver: zodResolver(quoteFormSchema(t)),
    defaultValues: startingQuote(booking, setup),
    mode: 'onTouched',
  });
  const price = (amountMinor: number) => formatMoney({ amountMinor, currency });

  return (
    <VenueSheet
      isNew
      form={form}
      send={(values) =>
        call(() =>
          bookingQuotesControllerQuote({
            client: browserApi,
            path: { orgId: organizationId, bookingId: booking.id },
            body: quoteBody(values),
          }),
        )
      }
      words={wordsFrom({ addTitle: t('title'), add: t('make'), added: t('made') })}
      onClose={onClose}
    >
      <FormSelectField
        control={form.control}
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
      <div className="grid grid-cols-2 gap-3">
        <FormTextField
          control={form.control}
          inputMode="numeric"
          label={t('plates')}
          name="plates"
        />
        <FormTextField
          control={form.control}
          description={t('discountHint')}
          inputMode="numeric"
          isRequired={false}
          label={t('discount')}
          name="discount"
        />
      </div>
      <FormMultiSelectField
        control={form.control}
        label={t('addOns')}
        name="addOnIds"
        options={setup.addOns.map(({ id, name, priceMinor, per }) => ({
          value: id,
          label: name,
          detail: t(per === 'PLATE' ? 'perPlate' : 'perBooking', { price: price(priceMinor) }),
        }))}
        placeholder={t('addOnsNone')}
      />
    </VenueSheet>
  );
}
