import { bookingsControllerChangeDetails } from '@mela/api-client';
import { enquiryValuesOf, familyBody } from '@mela/contracts';
import { useToast } from '@mela/native/toast';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { bookingQuery } from '../features/bookings/bookings-query';
import { EnquiryForm } from '../shared/enquiry-form';
import { useActiveOrganisation } from '../shared/organisations';
import { api } from '../shared/session';
import { SheetPage } from '../shared/sheet-page';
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
    <SheetPage title={t('editTitle')}>
      {booking.data && (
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
      )}
    </SheetPage>
  );
}
