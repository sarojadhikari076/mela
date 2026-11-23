'use client';

import { Paragraph } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { venueControllerCreateShift, venueControllerUpdateShift } from '@mela/api-client';
import type { ShiftInput, ShiftView } from '@mela/contracts';
import { shiftEnd } from '@mela/contracts';
import { FormTextField } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { browserApi } from '../../lib/browser/browser-api';
import { minutesOf, timeOf } from '../../lib/venue-format';
import { TimeOfDayField } from '../../shared/forms/time-of-day-field';
import { useVenueCall, VenueSheet } from '../../shared/forms/venue-sheet';

type ShiftWords = ReturnType<typeof useTranslations<'venue.shift'>>;

const shiftFormSchema = (t: ShiftWords) =>
  z.object({
    name: z.string().trim().min(1, t('nameRequired')).max(40),
    starts: z.string().refine((value) => minutesOf(value) !== null, t('time')),
    ends: z.string().refine((value) => minutesOf(value) !== null, t('time')),
  });

type ShiftValues = z.infer<ReturnType<typeof shiftFormSchema>>;

function toBody({ name, starts, ends }: ShiftValues): ShiftInput {
  const startMinute = minutesOf(starts) ?? 0;

  return { name, startMinute, endMinute: shiftEnd(startMinute, minutesOf(ends) ?? 0) };
}

export type ShiftSheetProps = {
  organizationId: string;
  shift: ShiftView | undefined;
  onClose: () => void;
};

/** A shift the halls are let for, by two times of day; an end before the start is the next day. */
export function ShiftSheet({ organizationId, shift, onClose }: ShiftSheetProps) {
  const t = useTranslations('venue.shift');
  const call = useVenueCall();
  const form = useForm<ShiftValues>({
    resolver: zodResolver(shiftFormSchema(t)),
    defaultValues: {
      name: shift?.name ?? '',
      starts: shift ? timeOf(shift.startMinute) : '',
      ends: shift ? timeOf(shift.endMinute) : '',
    },
    mode: 'onTouched',
  });

  function send(values: ShiftValues) {
    const body = toBody(values);

    return call(() =>
      shift
        ? venueControllerUpdateShift({
            client: browserApi,
            path: { orgId: organizationId, shiftId: shift.id },
            body,
          })
        : venueControllerCreateShift({ client: browserApi, path: { orgId: organizationId }, body }),
    );
  }

  return (
    <VenueSheet form={form} isNew={!shift} send={send} words={t} onClose={onClose}>
      <FormTextField
        control={form.control}
        description={t('nameHint')}
        label={t('name')}
        name="name"
      />
      <div className="grid grid-cols-2 gap-3">
        <TimeOfDayField control={form.control} label={t('starts')} name="starts" />
        <TimeOfDayField control={form.control} label={t('ends')} name="ends" />
      </div>
      <Paragraph className="text-muted" size="xs">
        {t('pastMidnight')}
      </Paragraph>
    </VenueSheet>
  );
}
