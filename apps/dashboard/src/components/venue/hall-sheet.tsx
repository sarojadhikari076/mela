'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { venueControllerCreateHall, venueControllerUpdateHall } from '@mela/api-client';
import {
  MAX_HALL_CAPACITY,
  VENUE_NAME_MAX_LENGTH,
  type CurrencyCode,
  type HallInput,
  type HallView,
  type ShiftView,
} from '@mela/contracts';
import { currencySymbol } from '@mela/i18n';
import { formatAmount, parseAmount } from '@mela/pricing';
import { FormTextField } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { FormMultiSelectField } from '../../shared/forms/form-multi-select-field';
import { FormSection } from '../../shared/forms/form-section';
import { useVenueCall, VenueSheet } from '../../shared/forms/venue-sheet';

type HallWords = ReturnType<typeof useTranslations<'venue.hall'>>;

const WHOLE = /^\d{1,5}$/;

const hallFormSchema = (t: HallWords) =>
  z.object({
    name: z.string().trim().min(1, t('nameRequired')).max(VENUE_NAME_MAX_LENGTH),
    seated: z
      .string()
      .regex(WHOLE, t('wholeNumber'))
      .refine((value) => Number(value) <= MAX_HALL_CAPACITY, t('tooMany')),
    floating: z
      .string()
      .regex(WHOLE, t('wholeNumber'))
      .refine((value) => Number(value) <= MAX_HALL_CAPACITY, t('tooMany')),
    partIds: z.array(z.string()).refine((ids) => ids.length !== 1, t('twoOrMore')),
    /** One a shift, in the shifts' order; empty means the hall isn't let on its own then. */
    rents: z.array(
      z.string().refine((value) => value.trim() === '' || parseAmount(value) !== null, t('amount')),
    ),
  });

type HallValues = z.infer<ReturnType<typeof hallFormSchema>>;

function toBody(
  { name, seated, floating, partIds, rents }: HallValues,
  shifts: readonly ShiftView[],
) {
  return {
    name,
    seatedCapacity: Number(seated),
    floatingCapacity: Number(floating),
    partIds,
    rents: shifts.flatMap(({ id }, index) => {
      const amountMinor = parseAmount(rents[index] ?? '');

      return amountMinor === null ? [] : [{ shiftId: id, amountMinor }];
    }),
  } satisfies HallInput;
}

export type HallSheetProps = {
  organizationId: string;
  currency: CurrencyCode;
  halls: readonly HallView[];
  shifts: readonly ShiftView[];
  /** Undefined for a new hall. */
  hall: HallView | undefined;
  onClose: () => void;
};

/**
 * A hall: its name, how many it seats and how many stand, the halls it joins if it is a combined
 * one, and its rent for each shift when it is let without food. Only single halls are offered as
 * parts, and a hall that is itself a part is offered none (decision 662).
 */
export function HallSheet({
  organizationId,
  currency,
  halls,
  shifts,
  hall,
  onClose,
}: HallSheetProps) {
  const t = useTranslations('venue.hall');
  const call = useVenueCall();
  const form = useForm<HallValues>({
    resolver: zodResolver(hallFormSchema(t)),
    defaultValues: {
      name: hall?.name ?? '',
      seated: hall ? String(hall.seatedCapacity) : '',
      floating: hall ? String(hall.floatingCapacity) : '',
      partIds: hall?.partIds ?? [],
      rents: shifts.map(({ id }) => {
        const rent = hall?.rents.find(({ shiftId }) => shiftId === id);

        return rent ? formatAmount(rent.amountMinor) : '';
      }),
    },
    mode: 'onTouched',
  });
  const isPart = hall !== undefined && halls.some(({ partIds }) => partIds.includes(hall.id));
  const singles = halls.filter(({ id, partIds }) => partIds.length === 0 && id !== hall?.id);
  const symbol = currencySymbol(currency);

  function send(values: HallValues) {
    const body = toBody(values, shifts);

    return call(() =>
      hall
        ? venueControllerUpdateHall({
            client: browserApi,
            path: { orgId: organizationId, hallId: hall.id },
            body,
          })
        : venueControllerCreateHall({ client: browserApi, path: { orgId: organizationId }, body }),
    );
  }

  return (
    <VenueSheet form={form} isNew={!hall} send={send} words={t} onClose={onClose}>
      <FormTextField control={form.control} label={t('name')} name="name" />
      <div className="grid grid-cols-2 gap-3">
        <FormTextField
          control={form.control}
          inputMode="numeric"
          label={t('seated')}
          name="seated"
        />
        <FormTextField
          control={form.control}
          inputMode="numeric"
          label={t('floating')}
          name="floating"
        />
      </div>
      {!isPart && singles.length >= 2 && (
        <FormMultiSelectField
          control={form.control}
          description={t('partsHint')}
          label={t('parts')}
          name="partIds"
          options={singles.map(({ id, name }) => ({ value: id, label: name }))}
          placeholder={t('noParts')}
        />
      )}
      {shifts.length > 0 && (
        <FormSection title={t('rents')}>
          {shifts.map(({ id, name }, index) => (
            <FormTextField
              key={id}
              control={form.control}
              description={index === 0 ? t('rentHint') : undefined}
              inputMode="decimal"
              isRequired={false}
              label={t('rent', { shift: name, symbol })}
              name={`rents.${index}`}
            />
          ))}
        </FormSection>
      )}
    </VenueSheet>
  );
}
