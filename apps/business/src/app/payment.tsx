import { bookingPaymentsControllerRecord } from '@mela/api-client';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useToast } from 'heroui-native';
import { useTranslations } from 'use-intl';

import { bookingMoneyQuery, bookingQuery } from '../features/bookings/bookings-query';
import { RecordPaymentForm } from '../features/bookings/record-payment-form';
import { useActiveOrganisation } from '../shared/organisations';
import { api } from '../shared/session';
import { SheetPage } from '../shared/sheet-page';
import { useVenueCall } from '../shared/venue-call';

/**
 * Money a family paid, recorded from their booking (decision 999): a page sheet. It starts on the
 * next instalment's payer, or the family's name.
 */
export default function PaymentRoute() {
  const t = useTranslations('money.record');
  const router = useRouter();
  const { toast } = useToast();
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const { organisation } = useActiveOrganisation();
  const organizationId = organisation?.id ?? '';
  const enabled = organisation !== null;
  const booking = useQuery({ ...bookingQuery(organizationId, bookingId), enabled });
  const money = useQuery({ ...bookingMoneyQuery(organizationId, bookingId), enabled });
  const call = useVenueCall(organizationId);
  const next = money.data?.instalments.find(({ dueMinor }) => dueMinor > 0);

  return (
    <SheetPage title={t('addTitle')}>
      {booking.data && money.data !== undefined && (
        <RecordPaymentForm
          onSend={async (body) => {
            const problem = await call(() =>
              bookingPaymentsControllerRecord({
                client: api,
                path: { orgId: organizationId, bookingId },
                body,
              }),
            );

            if (problem === null) {
              toast.show({ variant: 'success', label: t('added') });
              router.back();
            }

            return problem;
          }}
          payer={next?.payer ?? booking.data.familyName}
        />
      )}
    </SheetPage>
  );
}
