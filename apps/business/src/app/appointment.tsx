import { bookingsControllerAddAppointment } from '@mela/api-client';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useToast } from 'heroui-native';
import { ScrollView } from 'react-native';
import { useTranslations } from 'use-intl';

import { AppointmentForm } from '../features/bookings/appointment-form';
import { useActiveOrganisation } from '../shared/organisations';
import { api } from '../shared/session';
import { SheetCancel } from '../shared/sheet-cancel';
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
    <>
      <Stack.Screen options={{ title: t('appointmentTitle') }} />
      <SheetCancel />
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerClassName="p-6"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
      >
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
      </ScrollView>
    </>
  );
}
