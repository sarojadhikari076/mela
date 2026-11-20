import { bookingsControllerChangeDetails } from '@mela/api-client';
import { enquiryValuesOf, familyBody } from '@mela/contracts';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useToast } from 'heroui-native';
import { ScrollView } from 'react-native';
import { useTranslations } from 'use-intl';

import { bookingQuery } from '../features/bookings/bookings-query';
import { EnquiryForm } from '../shared/enquiry-form';
import { useActiveOrganisation } from '../shared/organisations';
import { api } from '../shared/session';
import { SheetCancel } from '../shared/sheet-cancel';
import { useVenueCall } from '../shared/venue-call';

/** The family's details changed, from their booking: a page sheet (decision 997). */
export default function BookingDetailsRoute() {
  const t = useTranslations('bookings.booking');
  const router = useRouter();
  const { toast } = useToast();
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const { organisation } = useActiveOrganisation();
  const organizationId = organisation?.id ?? '';
  const booking = useQuery({
    ...bookingQuery(organizationId, bookingId),
    enabled: organisation !== null,
  });
  const call = useVenueCall(organizationId);

  return (
    <>
      <Stack.Screen options={{ title: t('editTitle') }} />
      <SheetCancel />
      {booking.data && (
        <ScrollView
          automaticallyAdjustKeyboardInsets
          contentContainerClassName="gap-6 p-6"
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
        >
          <EnquiryForm
            initial={enquiryValuesOf(booking.data)}
            onSend={async (values) => {
              const problem = await call(() =>
                bookingsControllerChangeDetails({
                  client: api,
                  path: { orgId: organizationId, bookingId },
                  body: familyBody(values),
                }),
              );

              if (problem === null) {
                toast.show({ variant: 'success', label: t('saved') });
                router.back();
              }

              return problem;
            }}
            send={t('save')}
            withSource={false}
          />
        </ScrollView>
      )}
    </>
  );
}
