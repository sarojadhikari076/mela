import { bookingPaymentsControllerVoid } from '@mela/api-client';
import { formatMoney } from '@mela/i18n';
import { useToast } from '@mela/native/toast';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { bookingMoneyQuery } from '../features/bookings/bookings-query';
import { VoidPaymentForm } from '../features/bookings/void-payment-form';
import { useActiveOrganisation } from '../shared/organisations';
import { api } from '../shared/session';
import { FormSheet } from '../shared/sheet-page';
import { useVenueCall } from '../shared/venue-call';

/** A payment voided with a reason, from its booking (decision 999): a page sheet. */
export default function VoidPaymentRoute() {
  const t = useTranslations('money');
  const router = useRouter();
  const { toast } = useToast();
  const { bookingId, paymentId } = useLocalSearchParams<{ bookingId: string; paymentId: string }>();
  const { organisation } = useActiveOrganisation();
  const organizationId = organisation?.id ?? '';
  const money = useQuery({
    ...bookingMoneyQuery(organizationId, bookingId),
    enabled: organisation !== null,
  });
  const call = useVenueCall(organizationId);
  const payment = money.data?.payments.find(({ id }) => id === paymentId);

  return (
    <FormSheet title={t('void.addTitle')}>
      {money.data && payment && (
        <VoidPaymentForm
          onSend={async (reason) => {
            const problem = await call(() =>
              bookingPaymentsControllerVoid({
                client: api,
                path: { orgId: organizationId, bookingId, paymentId },
                body: { reason },
              }),
            );

            if (problem === null) {
              toast.show({ variant: 'success', label: t('void.added') });
              router.back();
            }

            return problem;
          }}
          title={t('payment.actionsTitle', {
            amount: formatMoney({
              amountMinor: payment.amountMinor,
              currency: money.data.currency,
            }),
            payer: payment.payer,
          })}
        />
      )}
    </FormSheet>
  );
}
