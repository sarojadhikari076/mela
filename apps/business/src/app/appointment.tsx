import { bookingsControllerAddAppointment } from '@mela/api-client';
import { useToast } from '@mela/native/toast';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { AppointmentForm } from '../features/bookings/appointment-form';
import { useActiveOrganisation } from '../shared/organisations';
import { api } from '../shared/session';
import { FormSheet } from '../shared/sheet-page';
import { useVenueCall } from '../shared/venue-call';

/** A visit or tasting booked with the family, from their booking: a page sheet (decision 997). */
export default function AppointmentRoute() {
  const t = useTranslations('bookings.booking');
  const router = useRouter();
  const { toast } = useToast();
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const { organisation } = useActiveOrganisation();
  const organizationId = organisation?.id ?? '';
  const call = useVenueCall(organizationId);

  return (
    <FormSheet title={t('appointmentTitle')}>
      <AppointmentForm
        onSend={async ({ kind, at, note }) => {
          const problem = await call(() =>
            bookingsControllerAddAppointment({
              client: api,
              path: { orgId: organizationId, bookingId },
              body: { kind, at: at.toISOString(), note: note.trim() },
            }),
          );

          if (problem === null) {
            toast.show({ variant: 'success', label: t('appointmentAdded') });
            router.back();
          }

          return problem;
        }}
      />
    </FormSheet>
  );
}
