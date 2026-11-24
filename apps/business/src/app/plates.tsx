import { bookingsControllerChangeGuarantee } from '@mela/api-client';
import { useToast } from '@mela/native/toast';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { bookingQuery } from '../features/bookings/bookings-query';
import { PlatesForm } from '../features/bookings/plates-form';
import { useActiveOrganisation } from '../shared/organisations';
import { api } from '../shared/session';
import { FormSheet } from '../shared/sheet-page';
import { useVenueCall } from '../shared/venue-call';

/** An agreed booking's plate count, the family's final guarantee (P1g; decision 998). */
export default function PlatesRoute() {
  const t = useTranslations('bookings.changes');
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
    <FormSheet title={t('platesTitle')}>
      {booking.data && (
        <PlatesForm
          initial={booking.data.quote?.plates ?? booking.data.guests}
          onSend={async (plates) => {
            const problem = await call(() =>
              bookingsControllerChangeGuarantee({
                client: api,
                path: { orgId: organizationId, bookingId },
                body: { plates },
              }),
            );

            if (problem === null) {
              toast.show({ variant: 'success', label: t('platesSaved') });
              router.back();
            }

            return problem;
          }}
        />
      )}
    </FormSheet>
  );
}
