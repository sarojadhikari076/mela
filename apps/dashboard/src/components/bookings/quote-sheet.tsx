'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { bookingQuotesControllerQuote } from '@mela/api-client';
import { MAX_PLATES, type BookingView, type QuoteInput, type VenueSetup } from '@mela/contracts';
import { toCurrencyCode } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { FormTextField } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { FormMultiSelectField } from '../../shared/forms/form-multi-select-field';
import { FormSelectField } from '../../shared/forms/form-select-field';
import { useVenueCall, VenueSheet } from '../../shared/forms/venue-sheet';

import { wordsFrom } from './booking-sheet';

/** The select's value for a quote of the hall alone, with no package. */
const HALL_ONLY = 'hall-only';
const RUPEES = 100;
const WHOLE = /^\d{1,7}$/;

type QuoteWords = ReturnType<typeof useTranslations<'bookings.quote'>>;

const quoteFormSchema = (t: QuoteWords) =>
  z.object({
    packageId: z.string(),
    plates: z
      .string()
      .trim()
      .refine((value) => WHOLE.test(value) && Number(value) <= MAX_PLATES, t('platesInvalid')),
    addOnIds: z.array(z.string()),
    discount: z
      .string()
      .trim()
      .refine((value) => value === '' || WHOLE.test(value), t('discountInvalid')),
  });

type QuoteValues = z.infer<ReturnType<typeof quoteFormSchema>>;

/** The package the last quote chose, if it is still on the card; else the card's first. */
function startingPackage(booking: BookingView, setup: VenueSetup): string {
  const last = booking.quote?.input;

  if (last && last.packageId === null) {
    return HALL_ONLY;
  }

  const kept = setup.packages.find(({ id }) => id === last?.packageId);

  return kept?.id ?? setup.packages[0]?.id ?? HALL_ONLY;
}

/** Where the next quote starts: the last one's choices, or the guests the family gave. */
function startingValues(booking: BookingView, setup: VenueSetup): QuoteValues {
  const last = booking.quote?.input;
  const discount = last?.discountMinor ?? 0;

  return {
    packageId: startingPackage(booking, setup),
    plates: String(last?.plates ?? booking.guests ?? 0),
    addOnIds: last?.addOns.map(({ id }) => id) ?? [],
    discount: discount > 0 ? String(discount / RUPEES) : '',
  };
}

function toBody(values: QuoteValues): QuoteInput {
  return {
    packageId: values.packageId === HALL_ONLY ? null : values.packageId,
    plates: Number(values.plates),
    addOns: values.addOnIds.map((id) => ({ id, quantity: 1 })),
    discountMinor: values.discount === '' ? 0 : Number(values.discount) * RUPEES,
  };
}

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
    defaultValues: startingValues(booking, setup),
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
            body: toBody(values),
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
