import { bookingPaymentsControllerConfirm } from '@mela/api-client';
import type { BookingPaymentView } from '@mela/contracts';
import { useToast } from '@mela/native/toast';
import { openURL } from 'expo-linking';
import { useRouter } from 'expo-router';
import { Share } from 'react-native';
import { useTranslations } from 'use-intl';

import { familyWords } from '../../shared/family-words';
import { api } from '../../shared/session';

import type { PaymentActions } from './booking-actions';
import { useVenueSteps } from './use-venue-steps';

/** Where WhatsApp and Viber take a message to forward, as their own apps' links. */
export const SHARE_LINKS = {
  whatsapp: { app: 'WhatsApp', link: (text: string) => `whatsapp://send?text=${text}` },
  viber: { app: 'Viber', link: (text: string) => `viber://forward?text=${text}` },
} as const;

/** Sends a message from the manager's own phone, or says the app isn't on it. */
export function useShareMessage() {
  const t = useTranslations('bookings.quote');
  const { toast } = useToast();

  return (channel: keyof typeof SHARE_LINKS | 'share', message: string) => {
    if (channel === 'share') {
      void Share.share({ message }).catch(() => undefined);
      return;
    }

    const { app, link } = SHARE_LINKS[channel];

    openURL(link(encodeURIComponent(message))).catch(() => {
      toast.show({ variant: 'warning', label: t('noApp', { app }) });
    });
  };
}

/**
 * A payment's steps (decision 724; decision 999): "money seen" after the system's question,
 * which issues the numbered receipt and texts it; its receipt shared from the manager's phone in
 * Nepali, as the family reads it (decision 912), through the phone's share sheet, which lists
 * WhatsApp and Viber where they're installed; and voiding it with a reason, in a sheet.
 */
export function usePaymentActions(
  organizationId: string,
  bookingId: string,
  venueName: string,
): PaymentActions {
  const t = useTranslations('money');
  const router = useRouter();
  const { stepAfterYes } = useVenueSteps(organizationId);
  const shareMessage = useShareMessage();

  return {
    onMoneySeen: (payment: BookingPaymentView) => {
      void stepAfterYes(
        { title: t('confirm.title'), body: t('confirm.body'), yes: t('confirm.confirm') },
        () =>
          bookingPaymentsControllerConfirm({
            client: api,
            path: { orgId: organizationId, bookingId, paymentId: payment.id },
            body: { venueBillNumber: null },
          }),
        t('confirm.done'),
      );
    },
    onShareReceipt: (payment: BookingPaymentView) => {
      const link = payment.receipt?.link ?? '';
      const message = familyWords('receiptText', { venue: venueName, link });

      shareMessage('share', message);
    },
    onVoidPayment: (payment: BookingPaymentView) => {
      router.push({ pathname: '/void-payment', params: { bookingId, paymentId: payment.id } });
    },
  };
}
