'use client';

import { CircleCheck, Plus, TrashBin } from '@gravity-ui/icons';
import { Button, Chip, Paragraph } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  bookingsControllerAddAppointment,
  bookingsControllerMarkAppointment,
  bookingsControllerRemoveAppointment,
} from '@mela/api-client';
import {
  APPOINTMENT_KINDS,
  languageOf,
  type AppointmentView,
  type BookingView,
} from '@mela/contracts';
import { FormTextField, IconButton } from '@mela/ui';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { whenInNepal } from '../../lib/booking-format';
import { browserApi } from '../../lib/browser/browser-api';
import { DateTimeField } from '../../shared/forms/date-time-field';
import { FormRadioGroup } from '../../shared/forms/form-radio-group';
import { useVenueCall, VenueSheet } from '../../shared/forms/venue-sheet';
import { Panel } from '../../shared/panel';

import { wordsFrom } from './booking-sheet';

/** Nepal's offset, which never changes: a time typed for a visit is the palace's own clock. */
const NEPAL_OFFSET = '+05:45';

const appointmentFormSchema = z.object({
  kind: z.enum(APPOINTMENT_KINDS),
  at: z.string().min(1),
  note: z.string().max(1_000),
});

type AppointmentValues = z.infer<typeof appointmentFormSchema>;

type BookingPath = { orgId: string; bookingId: string };

export type BookingAppointmentsProps = {
  organizationId: string;
  booking: BookingView;
  canWrite: boolean;
};

/** Visits to see the hall and tastings of the menu, booked with the family (doc 22, P1d). */
export function BookingAppointments({
  organizationId,
  booking,
  canWrite,
}: BookingAppointmentsProps) {
  const t = useTranslations('bookings.booking');
  const [isAdding, setAdding] = useState(false);
  const path = { orgId: organizationId, bookingId: booking.id };
  const canChange = canWrite && booking.status !== 'COMPLETED' && booking.status !== 'CANCELLED';

  return (
    <Panel
      action={
        canChange && (
          <Button
            size="sm"
            variant="secondary"
            onPress={() => {
              setAdding(true);
            }}
          >
            <Plus aria-hidden />
            {t('addAppointment')}
          </Button>
        )
      }
      title={t('appointments')}
    >
      {booking.appointments.length === 0 ? (
        <Paragraph className="text-muted" size="sm">
          {t('appointmentsEmpty')}
        </Paragraph>
      ) : (
        <ul className="flex flex-col divide-y divide-separator">
          {booking.appointments.map((appointment) => (
            <AppointmentRow
              key={appointment.id}
              appointment={appointment}
              canChange={canChange}
              path={path}
            />
          ))}
        </ul>
      )}
      {isAdding && (
        <AppointmentSheet
          path={path}
          onClose={() => {
            setAdding(false);
          }}
        />
      )}
    </Panel>
  );
}

type AppointmentRowProps = { appointment: AppointmentView; path: BookingPath; canChange: boolean };

function AppointmentRow({ appointment, path, canChange }: AppointmentRowProps) {
  const t = useTranslations('bookings');
  const language = languageOf(useLocale());
  const call = useVenueCall();
  const kind = t(`appointmentKind.${appointment.kind}`);
  const appointmentPath = { ...path, appointmentId: appointment.id };

  return (
    <li className="flex items-center gap-2 py-2">
      <div className="flex min-w-0 grow flex-col">
        <span className="text-sm font-medium">
          {kind} · {whenInNepal(appointment.at, language)}
        </span>
        {appointment.note && (
          <span className="truncate text-xs text-muted">{appointment.note}</span>
        )}
      </div>
      {appointment.doneAt && (
        <Chip color="success" size="sm" variant="soft">
          {t('booking.appointmentDone')}
        </Chip>
      )}
      {canChange && (
        <>
          <IconButton
            icon={CircleCheck}
            label={t(
              appointment.doneAt ? 'booking.appointmentUndo' : 'booking.appointmentMarkDone',
              {
                kind,
              },
            )}
            size="sm"
            variant="ghost"
            onPress={() =>
              void call(() =>
                bookingsControllerMarkAppointment({
                  client: browserApi,
                  path: appointmentPath,
                  body: { done: !appointment.doneAt },
                }),
              )
            }
          />
          <IconButton
            icon={TrashBin}
            label={t('booking.appointmentRemove', { kind })}
            size="sm"
            variant="ghost"
            onPress={() =>
              void call(() =>
                bookingsControllerRemoveAppointment({ client: browserApi, path: appointmentPath }),
              )
            }
          />
        </>
      )}
    </li>
  );
}

type AppointmentSheetProps = { path: BookingPath; onClose: () => void };

/** A visit or tasting, at a time in the palace's own clock. */
function AppointmentSheet({ path, onClose }: AppointmentSheetProps) {
  const t = useTranslations('bookings');
  const call = useVenueCall();
  const form = useForm<AppointmentValues>({
    resolver: zodResolver(appointmentFormSchema),
    defaultValues: { kind: 'VISIT', at: '', note: '' },
    mode: 'onTouched',
  });

  return (
    <VenueSheet
      isNew
      form={form}
      send={(values) =>
        call(() =>
          bookingsControllerAddAppointment({
            client: browserApi,
            path,
            body: { kind: values.kind, at: `${values.at}${NEPAL_OFFSET}`, note: values.note },
          }),
        )
      }
      words={wordsFrom({
        addTitle: t('booking.appointmentTitle'),
        add: t('booking.addAppointment'),
        added: t('booking.appointmentAdded'),
      })}
      onClose={onClose}
    >
      <FormRadioGroup
        control={form.control}
        label={t('booking.appointmentKind')}
        name="kind"
        options={APPOINTMENT_KINDS.map((value) => ({
          value,
          label: t(`appointmentKind.${value}`),
        }))}
        orientation="horizontal"
      />
      <DateTimeField control={form.control} label={t('booking.appointmentAt')} name="at" />
      <FormTextField control={form.control} label={t('booking.appointmentNote')} name="note" />
    </VenueSheet>
  );
}
