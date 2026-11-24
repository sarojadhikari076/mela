import { bookingPaymentsControllerSchedule } from '@mela/api-client';
import { payersOf } from '@mela/contracts';
import { useToast } from '@mela/native/toast';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import {
  bookingMoneyQuery,
  bookingQuery,
  venueSetupQuery,
} from '../features/bookings/bookings-query';
import { ScheduleForm } from '../features/bookings/schedule-form';
import { useActiveOrganisation } from '../shared/organisations';
import { api } from '../shared/session';
import { FormSheet } from '../shared/sheet-page';
import { useVenueCall } from '../shared/venue-call';

/** A booking's payment schedule, set or changed (decision 998): a page sheet. */
export default function ScheduleRoute() {
  const t = useTranslations('money.schedule');
  const router = useRouter();
  const { toast } = useToast();
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const { organisation } = useActiveOrganisation();
  const organizationId = organisation?.id ?? '';
  const enabled = organisation !== null;
  const booking = useQuery({ ...bookingQuery(organizationId, bookingId), enabled });
  const money = useQuery({ ...bookingMoneyQuery(organizationId, bookingId), enabled });
  const setup = useQuery({ ...venueSetupQuery(organizationId), enabled });
  const call = useVenueCall(organizationId);
  const terms = setup.data?.terms;

  return (
    <FormSheet title={t('addTitle')}>
      {booking.data && money.data && terms && (
        <ScheduleForm
          familyName={booking.data.familyName}
          onSend={async (body) => {
            const problem = await call(() =>
              bookingPaymentsControllerSchedule({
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
          payers={payersOf(money.data)}
          quotedTotalMinor={booking.data.totalMinor}
          terms={terms}
          totalMinor={money.data.totalMinor}
        />
      )}
    </FormSheet>
  );
}
