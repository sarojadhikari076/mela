import { bookingPaymentsControllerRecord } from '@mela/api-client';
import type { BookingMoney } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { useToast } from '@mela/native/toast';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { bookingMoneyQuery, bookingQuery } from '../features/bookings/bookings-query';
import { RecordPaymentForm, type QuickAmount } from '../features/bookings/record-payment-form';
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
  const quickAmounts = useQuickAmounts(money.data ?? null);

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
          currency={money.data?.currency ?? 'NPR'}
          payer={next?.payer ?? booking.data.familyName}
          quickAmounts={quickAmounts}
        />
      )}
    </SheetPage>
  );
}

/**
 * The next instalment still owed, with its payer, and everything still due where that's more:
 * the amounts a family most often brings to the counter.
 */
function useQuickAmounts(money: BookingMoney | null): QuickAmount[] {
  const t = useTranslations('money');

  if (money === null) {
    return [];
  }

  const written = (amountMinor: number) => formatMoney({ amountMinor, currency: money.currency });
  const next = money.instalments.find(({ dueMinor }) => dueMinor > 0);
  const quick: QuickAmount[] = next
    ? [
        {
          key: next.id,
          label: t('record.quickNext', {
            stage: t(`stage.${next.stage}`),
            amount: written(next.dueMinor),
          }),
          amountMinor: next.dueMinor,
          payer: next.payer,
        },
      ]
    : [];

  return money.dueMinor > (next?.dueMinor ?? 0)
    ? [
        ...quick,
        {
          key: 'all',
          label: t('record.quickAll', { amount: written(money.dueMinor) }),
          amountMinor: money.dueMinor,
        },
      ]
    : quick;
}
